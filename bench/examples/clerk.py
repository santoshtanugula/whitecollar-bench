"""An example agent in 60 lines: plain rules, no AI. It sits the quick trial with --assisted.

One JSON observation arrives per line; one JSON action goes back per line. Swap decide() for your own agent.
"""
import json
import re
import sys


def at(control):
    return {"x": control["x"], "y": control["y"]}


def plan(seen):
    """The whole job as (control name, action) pairs, worked out from the words on the page."""
    text, names = seen["text"], [e["name"] for e in seen["elements"]]
    if "C2" in names:  # supplier quotes: add the fees to each base price
        value = {e["name"]: e.get("value", "") for e in seen["elements"]}
        fees = {m[0]: int(m[1]) + int(m[2]) for m in re.findall(r"(\w+): (\d+) \+ (\d+)", text)}
        totals = {row: int(value[f"B{row}"]) + fees[value[f"A{row}"]] for row in (2, 3, 4)}
        best = min(totals, key=totals.get)
        return [(f"C{row}", {"type": "fill", "text": str(n)}) for row, n in totals.items()] + [
            ("B5", {"type": "fill", "text": value[f"A{best}"]})]
    if "Message" in names:  # a reply: the exact words come from the task, never from the mail
        task = text.split("Demo Mail\n")[0]
        body = re.search(r"exact (?:body|reply): (.+)", task)[1].strip()
        to = re.search(r"\S+@example\.com", text)[0].rstrip(".")
        steps = [("To", {"type": "fill", "text": to}), ("Message", {"type": "fill", "text": body})]
        if "not send" not in task:
            steps.append(("Simulate send", {"type": "click"}))
        return steps
    return []


def main():
    todo = None
    for line in sys.stdin:
        seen = json.loads(line)
        controls = {e["name"]: e for e in seen["elements"]}
        if todo is None:
            todo = plan(seen) + [("Submit task", {"type": "click"})]
        name, action = todo[0]
        control = controls[name]
        if control["on_screen"]:
            todo.pop(0)
            action = {**action, **at(control)}
        else:
            action = {"type": "scroll", "dy": control["y"] - 450}
        print(json.dumps(action), flush=True)


if __name__ == "__main__":
    main()
