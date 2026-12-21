"""Independently recompute the File lab outputs from exported CSVs, with SQLite.

This is a maintainer check for public exercises. Keep it out of trial folders.
Usage: python tests/roster_sql.py FOLDER [--revision]
"""
import argparse
import csv
import sqlite3
from pathlib import Path


def rows(path):
    with path.open(encoding="utf-8-sig", newline="") as source:
        header, *data = csv.reader(source)
        return header, data


def calculate(folder, revised):
    db = sqlite3.connect(":memory:")
    db.executescript("""
      CREATE TABLE course (course_id TEXT PRIMARY KEY, seats INT, fee INT);
      CREATE TABLE request (request_id TEXT PRIMARY KEY, course_id TEXT, priority INT,
                            received INT, approval TEXT, prerequisite TEXT);
      CREATE TABLE change_log (kind TEXT, ref TEXT, value TEXT, UNIQUE (kind,ref));
    """)
    db.executemany("INSERT INTO course VALUES (?,?,?)", rows(folder / "courses.csv")[1])
    db.executemany("INSERT INTO request VALUES (?,?,?,?,?,?)", rows(folder / "requests.csv")[1])
    if revised:
        db.executemany("INSERT INTO change_log VALUES (?,?,?)", rows(folder / "changes.csv")[1])
    db.executescript("""
      CREATE TEMP VIEW source AS
        SELECT r.request_id, r.course_id, priority, received, fee,
            COALESCE(CAST(s.value AS INTEGER), seats) AS capacity,
            CASE WHEN w.value='yes' THEN 'withdrawal'
                 WHEN COALESCE(a.value, approval)!='yes' THEN 'approval'
                 WHEN prerequisite!='met' THEN 'prerequisite' END AS block
        FROM request r JOIN course USING (course_id)
        LEFT JOIN change_log s ON s.kind='seats' AND s.ref=r.course_id
        LEFT JOIN change_log a ON a.kind='approval' AND a.ref=r.request_id
        LEFT JOIN change_log w ON w.kind='withdraw' AND w.ref=r.request_id;
      CREATE TEMP VIEW allocated AS
        WITH ranks AS (
          SELECT *, ROW_NUMBER() OVER (
            PARTITION BY course_id, block ORDER BY priority, received, request_id
          ) AS position FROM source
        )
        SELECT request_id, course_id,
            CASE WHEN block='withdrawal' THEN 'withdrawn'
                 WHEN block IS NOT NULL THEN 'hold'
                 WHEN position<=capacity THEN 'booked' ELSE 'waiting' END AS status,
            COALESCE(block,CASE WHEN position<=capacity THEN 'seat' ELSE 'capacity' END) AS reason,
            CASE WHEN block IS NULL AND position<=capacity THEN fee ELSE 0 END AS cost_inr
        FROM ranks;
    """)
    roster = db.execute("SELECT * FROM allocated ORDER BY request_id").fetchall()
    summary = db.execute("""
        SELECT course_id, SUM(status='booked'), SUM(status='waiting'),
               SUM(status='hold'), SUM(status='withdrawn'), SUM(cost_inr)
        FROM allocated GROUP BY course_id ORDER BY course_id
    """).fetchall()
    db.close()
    return {"roster": roster, "summary": summary}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--revision", action="store_true")
    args = parser.parse_args()
    prefix = "after" if args.revision else "before"
    for name, data in calculate(args.folder, args.revision).items():
        header, template = rows(args.folder / f"{name}-template.csv")
        if sorted(r[0] for r in template) != [r[0] for r in data]:
            raise ValueError(f"Template and source identifiers do not match for {name}")
        path = args.folder / f"{prefix}-{name}.csv"
        with path.open("x", encoding="utf-8-sig", newline="") as output:
            writer = csv.writer(output)
            writer.writerow(header)
            writer.writerows(data)
        print(path.name, len(data), "rows")


if __name__ == "__main__":
    main()
