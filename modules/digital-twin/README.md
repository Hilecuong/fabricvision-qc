# Sewing Line Digital Twin

A five-station experiment for testing a change before a sewing-line trial. The figures are simulated. There is no sensor feed or production database.

## Run and verify

Open index.html here directly, or run `python -m http.server 8712 --bind 127.0.0.1` at the repository root and visit [the module](http://127.0.0.1:8712/modules/digital-twin/). The existing ../../xlsx.js supplies Excel export. Keep the directory structure on GitHub Pages. After integration, add a link to `modules/digital-twin/index.html` on the production page.

From the root with Node 22+ run these commands. Stop any manual server on 8712 first. The UI test starts its own server and requires Playwright with Chromium or CHROME_PATH pointing to Chrome. Set NODE_PATH if Playwright is installed outside the project. FV_SHOTS selects the screenshot and PDF directory, otherwise the test uses a temporary directory.

```sh
node --test tests/digital-twin/unit.test.cjs
node tests/digital-twin/ui.cjs
node tests/production.cjs
node tests/staffing.cjs
```

## Model

Simulation.js advances to the earliest completion, outage boundary or shift end. Simultaneous completions settle together. Stations pull FIFO from downstream to upstream before new material enters Shoulder. A zero buffer allows direct handoff. Otherwise a finished piece occupies its machine until space opens. A breakdown pauses work and preserves remaining service. No starts occur at closing time. A piece finishing Hem exactly at closing counts.

Each run starts empty. Material is available up to the supply limit. Demand sets the pace benchmark and does not cap releases. Transfer time, scrap, setup and rework are zero. The shift clock excludes breaks. A stop is centered in net time. B normally operates Collar. In the relief scenario F covers Shoulder and A works Collar at 80% pace, consistent with the demo skill matrix. Relief cannot move prep. This is a prescribed coverage example, not general staff scheduling.

The optimizer enumerates the original assignment and one adjacent alternative for a single indivisible preparation task of up to eight seconds, leaving at least one second for Collar. It checks predecessors, training, equipment and the transfer cap, keeping the original in a tie. It minimizes the longest effective cycle within those choices. The other four sewing tasks and the core Collar operation are fixed. WIP and waiting are measured consequences, not guaranteed savings. Each proposal starts at time zero. Apply and Undo switch between two synchronized histories. No randomness is used, so no seed is needed.

## Measures

- Standard work is assumed. SMV = total standard seconds / 60. To import observations first use mean seconds × performance rating × (1 + allowance on normal time).
- Effective cycle = standard seconds / pace. Capacity = 3,600 / longest staffed cycle. An uncovered station stops the line. Takt = net shift seconds / required pieces.
- Balance = 100 × total effective work / (staff × longest cycle). Delay = 100 minus balance. These measures require full staffing.
- Output counts departures. Throughput = output / net elapsed hours. Labor productivity divides throughput by staffed headcount. Utilization = busy / scheduled elapsed time, including downtime in the denominator. Target attainment = output / demand.
- WIP = admitted pieces minus departures. Average WIP = sum of WIP × duration between events / elapsed seconds. Lead = completion minus release. Waiting sums FIFO time and post-service blocking. An interruption during service contributes to lead, not queue waiting.
- Little’s law compares throughput per second × mean completed lead in seconds with time-average WIP. The finite run also includes age accumulated by unfinished pieces. Blank denominators display a dash.
- The default order needs 640 pieces in 28,800 seconds. With sufficient supply, the first unit takes 191 seconds. Check output independently with 1 + floor((28,800 − 191) / cycle). The original yields 597, the proposal 716. Theoretical capacities are 75 and 90 per hour. Neither result is a measured factory gain.

## Demo 60 giây

1. Chọn **Original line**, tốc độ 100× và **Start simulation**. Quan sát hàng chờ trước Collar tăng. Bấm **Pause**.
2. Bấm **Run full shift**. Chỉ vào 597 sản phẩm so với mục tiêu 640. Takt là 45 giây, còn Collar mất 48 giây.
3. Bấm **Optimize line balance** rồi **Apply recommendation**. Chỉ phần sọc trên cột Shoulder. Tổng công việc vẫn là 191 giây.
4. So sánh 716 với 597 trên cùng ca. Bấm **Undo** để trở lại phương án cũ. Chọn **Machine breakdown** và chạy hết ca nếu được hỏi về sự cố.
5. Thử **Operator absence → Edit assumptions → Assign F + A relief → Restart with settings**. Dùng **Excel workbook** để lưu lại cả hai phương án.

## English walkthrough

“Here’s a five-person sewing line. We need 640 pieces in eight hours, so one piece should come off the line every 45 seconds. Watch the queue before Collar. That operation takes 48 seconds, and the line finishes 597 pieces. I wanted to see whether we could meet the target with the same team. The shoulder operator has spare time, so I moved eight seconds of preparation there. The longest cycle drops to 40 seconds. Both runs start empty, and both have the same amount of work per piece. The second run finishes 716 pieces. Before trying this on the floor, I’d check the operator’s training and equipment, then measure output, defects and operator comfort during a short pilot.”

## Interview questions

1. **How do takt and cycle differ?** Takt comes from customer demand. Cycle describes how long the operation takes.
2. **Why reduce waiting?** It shortens the time a piece spends in the line and can reduce inventory without changing sewing speed.
3. **Why does a bottleneck limit throughput?** Each piece needs that station, so its processing rate caps sustained output.
4. **Can lower WIP reduce output?** Yes. A small buffer can leave the next station without work during a stop.
5. **How would you validate the model?** Observe several comparable shifts, record cycle distributions, queues and stops, then compare predictions with separate shifts.
6. **What does the simulation omit?** Learning, variable handling time, quality losses and real machine telemetry.
7. **Why might hourly output fall short of capacity?** Start-up, interruptions and finite material supply reduce completions.
8. **How do skills affect the plan?** An operator must be qualified. Slower coverage changes the effective cycle and may move the constraint.
9. **How would you implement a change safely?** Review the method with the team, check reach and equipment, train the operator and stop the pilot if quality or comfort worsens.
10. **How would you judge the pilot?** Compare good pieces per labor hour, first-pass yield, WIP and feedback on matched orders before and after.
