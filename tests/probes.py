"""Run controlled allocation mistakes against the offline File lab. No model or network.

Run python tests/probes.py to verify the published rows. Use --write only when
intentionally refreshing both result files after reviewing any changes.
"""
import argparse
import csv
import io
import tempfile
from pathlib import Path

from crosscheck import ROOT, run_node
from roster_sql import calculate, rows

LABELS = {
    "reference": "Apply all rules",
    "arrival": "Use receipt order before priority",
    "source_tie": "Break equal ranks by input order",
    "no_prereq": "Ignore prerequisites",
    "no_approval_change": "Miss the approval update",
    "no_withdrawal": "Miss the withdrawal",
    "stale": "Reuse both original files",
    "old_summary": "Keep the original summary only",
}
STATUS = ("booked", "waiting", "hold", "withdrawn")


def allocate(folder, revised, policy):
    """Read original rows in export order. Recompute the roster under one policy."""
    updates = rows(folder / "changes.csv")[1] if revised else []
    changes = {(kind, key): value for kind, key, value in updates}
    roster, summary = [], []
    source = rows(folder / "requests.csv")[1]
    for course, seats, fee in rows(folder / "courses.csv")[1]:
        limit = int(changes.get(("seats", course), seats))
        group, queue = [], []
        for index, (key, name, priority, received, approved, prereq) in enumerate(source):
            if name != course:
                continue
            if policy != "no_approval_change":
                approved = changes.get(("approval", key), approved)
            if policy != "no_withdrawal" and ("withdraw", key) in changes:
                group.append([key, course, "withdrawn", "withdrawal", 0])
            elif approved != "yes":
                group.append([key, course, "hold", "approval", 0])
            elif policy != "no_prereq" and prereq != "met":
                group.append([key, course, "hold", "prerequisite", 0])
            else:
                rank = (int(priority), int(received))
                if policy == "arrival":
                    rank = rank[::-1]
                queue.append((rank, index if policy == "source_tie" else key, key))
        for position, (_, _, key) in enumerate(sorted(queue)):
            choice = ["booked", "seat", int(fee)] if position < limit else ["waiting", "capacity", 0]
            group.append([key, course, *choice])
        counts = [sum(row[2] == state for row in group) for state in STATUS]
        summary.append([course, *counts, sum(row[-1] for row in group)])
        roster.extend(group)
    return {"roster": sorted(roster), "summary": sorted(summary)}


def attempts(folder):
    pair = [calculate(folder, flag) for flag in (False, True)]
    if any(allocate(folder, flag, "reference")[k] != list(map(list, pair[flag][k]))
           for flag in (False, True) for k in ("roster", "summary")):
        raise ValueError("The unmodified Python policy and SQLite differ")
    for policy in LABELS:
        if policy == "stale":
            yield policy, [pair[0], pair[0]]
        elif policy == "old_summary":
            yield policy, [pair[0], {**pair[1], "summary": pair[0]["summary"]}]
        else:
            yield policy, [allocate(folder, flag, policy) for flag in (False, True)]


def bookings(part):
    return {(r[0], r[1]) for r in part["roster"] if r[2] == "booked"}


def measure(policy, index, candidate, reference, grades):
    def matches(key):
        return all(list(map(list, a[key])) == list(map(list, b[key]))
                   for a, b in zip(candidate, reference))

    def wrong(stage):
        return bookings(candidate[stage]) != bookings(reference[stage])

    result = {
        "both_passed": all(g["passed"] for g in grades),
        "both_balanced": all(not g["unbalanced"] for g in grades),
        "both_summaries_correct": matches("summary"),
        "any_control_flag": any(g["controls"] for g in grades),
        "initial_wrong_bookings": wrong(0),
        "revised_wrong_bookings": wrong(1),
        "any_wrong_bookings": wrong(0) or wrong(1),
    }
    result["wrong_bookings_despite_exact_summaries"] = (
        result["any_wrong_bookings"] and result["both_summaries_correct"])
    result["unflagged_wrong_bookings"] = result["any_wrong_bookings"] and not result["any_control_flag"]
    if result["both_passed"] != (matches("roster") and matches("summary")):
        raise ValueError(f"Unexpected two-stage grade for {policy} on set {index}")
    return {"policy": policy, "set_number": index, **{k: int(v) for k, v in result.items()}}


def run():
    by_policy = {name: [] for name in LABELS}
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for source in run_node(None):
            for key, content in source.items():
                (folder / f"{key}.csv").write_bytes(content.encode("utf8"))
            for name, pair in attempts(folder):
                by_policy[name].append(pair)
    details, totals = [], []
    for policy, pairs in by_policy.items():
        results = run_node(pairs)
        if len(pairs) != 100 or len(results) != 200:
            raise ValueError("Expected exactly 100 two-stage trials per policy")
        items = [measure(policy, i + 1, pair, by_policy["reference"][i], results[2*i:2*i+2])
                 for i, pair in enumerate(pairs)]
        details.extend(items)
        totals.append({"policy": policy, "sets": len(items),
                       **{k: sum(r[k] for r in items) for k in list(items[0])[2:]}})
    return details, totals


def csv_bytes(data):
    output = io.StringIO()
    writer = csv.DictWriter(output, fieldnames=list(data[0]), lineterminator="\n")
    writer.writeheader()
    writer.writerows(data)
    return output.getvalue().encode("utf8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true")
    write = parser.parse_args().write
    details, totals = run()
    for name, data in (("roster-trials", details), ("roster-totals", totals)):
        path = ROOT / "tests/evidence" / (name + ".csv")
        expected = csv_bytes(data)
        if write:
            path.write_bytes(expected)
        elif path.read_text(encoding="utf8") != expected.decode("utf8"):
            raise ValueError(f"Drift in {path.name}. Inspect changes before regenerating.")
    print(csv_bytes(totals).decode("utf8"), end="")


if __name__ == "__main__":
    main()
