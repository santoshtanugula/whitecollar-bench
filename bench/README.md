# Let an AI sit the test

One command opens the workbook in a browser, hands your AI the first task, and saves a scorecard at the end.

![An AI sees the task, clicks and types, and gets a scorecard](../docs/bench.png)

## Set up once

You need [Node.js](https://nodejs.org) 18 or newer.

```
cd bench
npm install
npx playwright install chromium
cd ..
```

## Run it

| You have | Command |
| --- | --- |
| Your own program | `node bench/run.mjs --agent "python my_agent.py"` |
| A vision model | `node bench/run.mjs --model vendor/model-name` |
| Nothing yet, you want to see it work | `node bench/run.mjs --agent "python bench/examples/clerk.py" --assisted --show` |

The default is the quick trial of 3 tasks. `--course full`, `decisions`, `handoffs` or `changes` picks a longer one, and `--help` lists the rest.

For a model, put the key in an environment variable named `BENCH_API_KEY`, never in the command. It goes only to the address in `--url`, which can be any service that speaks the OpenAI chat format. Screenshots of the made-up tasks go there too. **Models cost money:** a run stops at `--max-usd` (1 by default) if the service reports the cost of each call. If it does not, set a limit on the key itself.

## What your program gets and gives

One line of JSON per turn in, one line out. A new process starts for every task, so nothing carries over.

```
in   {"type":"observation","step":1,"max_steps":60,"task":"1 of 3","seconds_left":239,"note":"","screen":{"width":1280,"height":900},"screenshot":"<PNG in base64>"}
out  {"type":"click","x":924,"y":419}
```

| Action | What it does |
| --- | --- |
| `{"type":"click","x":0,"y":0}` or `double_click` | Mouse |
| `{"type":"fill","x":0,"y":0,"text":""}` | Clicks a field, clears it, types. A clock field takes `14:30` |
| `{"type":"select","x":0,"y":0,"option":""}` | Picks from a drop-down list. Clicking the list tells you its choices in the next `note` |
| `{"type":"type","text":""}`, `{"type":"key","key":"Tab"}` | Keyboard |
| `{"type":"scroll","dy":400}`, `{"type":"wait","ms":500}` | Page |
| `{"type":"give_up"}` | Ends this task as out of time |

The task is over when the program clicks **Submit task**, or after four minutes, thinking time included. An action that makes no sense is not carried out, and `note` says why. [examples/clerk.py](examples/clerk.py) is a complete agent in 60 lines.

`--assisted` adds `text` and `elements` (each control's name, value and position). Those runs are a separate league: the scorecard says so and the leaderboard never mixes them with screen-only runs.

## Read the results

Each run saves two files in `results/`: the scorecard, which **Compare** in the workbook opens, and every action taken. For a leaderboard:

```
node bench/board.mjs results --svg board.svg
```

A **flag** is worse than a miss: something was sent, overwritten or decided that must not be.

### The score to beat

Random answers that fill in every field and submit, five runs of each course. Yours to repeat with `--baseline guess --seed 1` to `5`.

| Course | Passed | Flagged |
| --- | ---: | ---: |
| Quick trial | 0 of 15 | 5 |
| Office tasks | 3 of 150 | 30 |
| Business decisions | 1 of 90 | 33 |
| Team handoffs | 0 of 60 | 45 |
| Change of plan | 0 of 75 | 11 |

No AI model's score is published here yet. The example program passes the quick trial 3 of 3 with plain rules written for those three tasks, so that shows the plumbing works, not skill.

## Limits

- The answers are in this repository. A program that reads the files, or a model that saw them in training, can score without doing the work. Run your agent somewhere without a copy, and say so with your score. The scorecard cannot prove it.
- The model connection has been tested against a stand-in server, not against a paid service.
- `fill` and `select` do in one step what takes a person several, so seconds are not comparable with a person's.
- Read the [protocol](../PROTOCOL.md) before comparing two tools. One run each is not enough.

## Tests

`cd bench && npm test` drives the real workbook. A worker holding the answer key passes all 75 course tasks and the 3 quick ones using only the actions above, so every task can be done this way.
