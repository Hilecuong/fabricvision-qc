# FabricVision – AI-Assisted Quality Inspection & Production Optimization

[Tiếng Việt](https://hilecuong.github.io/fabricvision-qc/?lang=vi) · [English](https://hilecuong.github.io/fabricvision-qc/?lang=en)

Choose a language in the top bar. The choice carries across all 11 pages in this browser. QC exports use localized headers and preserve the recorded values for reimport.

[Open the demo](https://hilecuong.github.io/fabricvision-qc/) · [Camera](https://hilecuong.github.io/fabricvision-qc/live.html) · [Video benchmark](video-benchmark.csv)

When I inspected cables, I used production records to trace defects back to a lot. I built FabricVision to explore how inspectors can check AI predictions and how production teams can reduce waiting time on a sewing line.

Try the [layout case study](https://hilecuong.github.io/fabricvision-qc/production.html#layout). In the simulation, a U-shaped line reduces travel from 54 to 18 meters per bundle. Combining that layout with 25% less queued work in process cuts lead time from 70.98 to 53.66 minutes per piece compared with the original line.

**Start 60-second demo** takes you through two saved predictions at a threshold of 0.25. On Sample A, choose **Hole** and **NG · Fail**. Move to Sample C and choose **OK · Pass** to override a false alarm. Select **See shift report** to compare both decisions with the model flags.

Prefer to explore? **Inspect on your own** opens the same controls without the guide. Change the confidence threshold, check a third sample or try the live camera. The standard starting threshold is 0.08.

The three samples use saved predictions. The browser camera runs a hole detector locally. The separate Windows app uses Python and Streamlit for inspection by lot, product and shift.

## Follow a shift

Choose **Send to QC records** in Shift review. Check the date, lot and shift before importing. The register keeps decisions in this browser. Export a JSON backup to preserve corrections across devices.

Filter the register to one lot and date, then choose **Preview lot in SPC**. Only the two counts travel to the chart. Confirm the samples are comparable before adding a point. A handful of selected demo images cannot estimate a factory defect rate. The five L08 examples in the register are independent of the 300-piece L08 investigation.

## Follow one bundle

[Factory Operations](https://hilecuong.github.io/fabricvision-qc/modules/operations/) offers a local sample shift and a separate staff workflow for assigned shifts. Choose **Try a sample shift → B001 → Recheck → Release**. The hold remains in first-pass yield and the defect report after the bundle moves to Cutting. It does not import the seeded staff demo, shared rooms or browser records. See the [setup, security model, metric definitions and tests](server/operations.md).

The [staff shift log](https://hilecuong.github.io/fabricvision-qc/modules/bundles/staff.html?lang=en) requires an assigned account. Each phone checks the server every 2.5 seconds while the page is visible. A supervisor can close the browser without ending a shift. See [roles and setup](server/README.md). The public QR demo below works without an account.

[Theo dõi bó hàng bằng tiếng Việt](https://hilecuong.github.io/fabricvision-qc/modules/bundles/?lang=vi) · Máy thứ nhất chọn **Mở ca chung → Mời bằng QR**. Máy khác dùng camera điện thoại quét mã mời, mở liên kết và bấm **Vào ca chung**. Sau đó dùng **Quét tem QR** trên trang để mở bó hàng. Kiểm tra đúng mã và số lượng trước khi bấm **Xác nhận đã nhận**. Giữ trang máy chủ mở và xuất báo cáo trước khi kết thúc ca. Mở ca mới sẽ dùng 40 bó mẫu riêng.

Open [B003](https://hilecuong.github.io/fabricvision-qc/modules/bundles/#B003) and choose **NG · Hold**. The card opens a bundle-specific NCR and blocks transfer. Record rework, pass reinspection and send the bundle to Cutting. Advance the clock twice before confirming receipt to see a 30-minute delay. The first-pass yield still reflects the failed check.

Alternatively, save a decision on Sample A and use **Link this check to demo bundle B003**. Confirm the decision on the card. Reset the bundle demo first if B003 has already been inspected.

Try [Station handoffs](https://hilecuong.github.io/fabricvision-qc/modules/bundles/#handoffs) after resetting the demo. Cutting and Printing both have four bundles waiting. Only Printing has four delays. Select Printing and confirm receipt of B002. Its 45-minute wait becomes a 46-minute transfer because the action advances the clock by one minute. Three bundles remain in the Printing queue. The Transfers sheet in Excel and the transfer CSV keep both dispatch and receipt times. This interval includes transit and waiting for acknowledgment.

Each bundle label identifies a simulated bundle. Scanning opens its card without moving it. Solo history stays in the browser. For a separate live demo, choose **Start shared shift → Invite by QR**. Scan the invitation with a second phone and tap **Join shift**. Scan bundle labels inside that page. The host checks the current bundle state before accepting each action. Each action advances the simulated clock one minute. Export Excel before closing the host tab, which ends the session.

Shared shifts use [PeerJS](https://peerjs.com/) 1.5.5 (MIT), public signaling and WebRTC. They require internet and a network that permits WebRTC. Keep the host awake. Everyone with the invitation can edit, so use trusted devices and demo data only. There is no permanent server log or staff authentication. Other modules and private QC records do not sync. Run `node tests/room.cjs` with Playwright and Chrome to exercise a three-browser shift.

Choose **IE tools** on the [home page](https://hilecuong.github.io/fabricvision-qc/) and expand **Explore 6 engineering tools** for these exercises.

| Question | Tool |
| --- | --- |
| Can I count a tracked hole once as it crosses the line? | [Camera lab](modules/computer-vision/README.md) |
| Which decisions changed and why? | [QC history and corrections](modules/database/README.md) |
| Which bundles are waiting for receipt or reinspection? | [Bundle tracking](https://hilecuong.github.io/fabricvision-qc/modules/bundles/) |
| What evidence would justify closing an action? | [Quality investigation](modules/quality-engineering/README.md) |
| Where does work build up on the line? | [Digital twin](modules/digital-twin/README.md) |
| Which orders run late under each schedule? | [Gantt planner](modules/production-planning/README.md) |

## What I measured

### Live inspection and bundle records

Open Bundle tracking, select B003 at Fabric QC, then choose **Camera inspection**. Start the camera and select **Use this result for QC**. Check the fabric and confirm OK or NG. A suggestion never moves a bundle automatically. The demo stores the mode, region count, review timestamp and applicable threshold in the event note. With [camera.sql](server/camera.sql) applied, staff mode records the decision and AI details together in Supabase. Scan the staff label to open that shift and bundle. Earlier local-only evidence stays on its original browser. On older servers, confirm local-only storage explicitly or cancel. A network error never triggers an automatic second write. No camera images are saved by this workflow.

- **YOLO** runs on the viewing device. The optional pattern setting raises the score floor to 0.15. It can hide true holes. This is a review aid, not a calibrated probability.
- **V80** requires the separate local research workspace, its trained weights and Python environment. Start v80_bridge.py from the workspace root with that workspace on PYTHONPATH. Use the published HTTPS page on the same PC and allow local network access if prompted. The service accepts grayscale frames on 127.0.0.1:8765 from the GitHub Pages origin. Stop with Ctrl+C. Keep one active feed. V80 expects fabric moving right to left and shows a buffered frame with the most proposals from each batch. Stopping discards pending frames.
- **V46** uses the same service for stationary checks and dots. Fill the square with flat fabric. Unsupported textures require manual review. Only the pattern-specific branch is enabled. On 166 previously used HKU development images it matched 15 of 21 hole regions at IoU >= 0.5, returned no boxes on 85 clean and 66 other-defect images, and abstained on 59 images across those groups. Abstentions are included in the totals. This is not an independent camera benchmark.

The public camera screens for holes. The separate V83 research prototype also tracks possible oil stains. I replayed eight segments from three [TSFabrics sequences by Ni et al.](https://doi.org/10.6084/m9.figshare.29573381.v1) and compared V83 with V80.

| Replay | Hole precision | Hole recall | Clean frames flagged by V80 | Clean frames flagged by V83 |
|---|---:|---:|---:|---:|
| 3,686 scored frames | 97.71% | 95.17% | 2/3,425 | 2/3,425 |
| 926 retained after simulated drops | 94.03% | 91.30% | 0/859 | 8/859 |

Both versions detected 256 of 269 labeled hole regions with six false boxes on full replay. I matched regions one-to-one at IoU ≥ 0.50. Counts are per frame and can include repeated views of a defect. The second row uses a subset of the same footage, sampling every two to six frames with seed 84001. The CSV includes additional development and negative tests. Rows overlap and should be read separately.

**Release decision.** I kept the existing demo model. Oil alerts added reviews when frames were dropped, and independent oil footage is still needed. The replay figures do not measure webcam performance.

Run `python tests/replay.py` to check the published totals against the eight segment rows in the CSV. This checks the arithmetic without rerunning inference.

## Sewing line simulations

[Compare three layouts and queue settings in 60 seconds](https://hilecuong.github.io/fabricvision-qc/production.html#caseStudy). Open **Quick guide** for English and Vietnamese instructions. The first comparison isolates travel time. The second changes only the queues. Use **Undo last change** to restore the preceding trial. Export Excel includes the comparison in the VSM sheet.

The examples below use simulated counts and costs. Each link opens a specific decision.

| Question | Try this |
|---|---|
| Can five operators meet the target? | [Move prep work from Collar to Shoulder](https://hilecuong.github.io/fabricvision-qc/production.html#balance) and compare the slowest cycles. |
| Who can cover an absence? | [Change the relief operator’s skills](https://hilecuong.github.io/fabricvision-qc/production.html#coverage) and check the assignment. |
| Where does a bundle spend its time? | [Try a U-shaped line](https://hilecuong.github.io/fabricvision-qc/production.html#layout). Travel drops from 54 to 18 m per bundle. Waiting still dominates lead time. |
| Which lot needs investigation? | [Inspect L08](https://hilecuong.github.io/fabricvision-qc/quality.html). Its 24 rejects in 300 pieces exceed the control limit. Follow the case through corrective action. |
| Does a faster changeover save cash? | [Try offline preparation](https://hilecuong.github.io/fabricvision-qc/improvement.html), then set the avoidable share to zero. |

<details>
<summary>Worked examples and assumptions</summary>

### Test a faster style change

Open the [management dashboard](https://hilecuong.github.io/fabricvision-qc/improvement.html) and choose **Try offline preparation**. Moving three tasks to a support operator reduces the simulated stop from 32 to 12 minutes. At the same running speed and first-pass yield, the line would finish 584 good pieces instead of 556, still 56 short of target.

Change **Avoidable share** to zero to see why recovered time may not save money. The cost model charges every minute of support work and only credits avoidable costs. The A3 report keeps forecasts separate from observations. Print it or export the six-sheet workbook before leaving the page.

From Production, **Quality cost → Analyze shift in OEE** carries over good pieces, failed pieces and the target. Set the ideal cycle, breaks, downtime and costs for the scenario separately.

### Cover an absent operator

Open the [skill matrix](https://hilecuong.github.io/fabricvision-qc/production.html#coverage). With B absent, A covers Collar at 80% of the standard rate and F takes Shoulder. The collar cycle rises from 48 to 60 seconds. Select **B absent · F trained on collar** to compare the same headcount with a qualified relief operator. The simulated eight-hour capacity rises from 480 to 600 pieces before rejects and stops. These are planning estimates. Check actual cycle times and first-pass yield during a pilot.

### Investigate a quality signal

Open [Quality control](https://hilecuong.github.io/fabricvision-qc/quality.html). Lot L08 has 24 defective units out of 300. Its 8% rate exceeds the p-chart upper limit. The chart uses a simulated historical rate of 3% and adjusts the limits for each lot size. A signal prompts investigation and does not identify the cause.

1. Select **Draft NCR**, then **Fill example** and **Create NCR**. This locks the lot counts.
2. In CAPA, choose **Fill example** and **Save action plan**. Record follow-up counts and evidence. Try one repeat in 100 units to see the plan return for revision.
3. Export the workbook before closing the tab. The demo stores reports in the current tab and uses a sample closure rule of zero repeats in at least 100 units.

### Follow a bundle through the line

[Factory layout](https://hilecuong.github.io/fabricvision-qc/production.html#layout) lets you swap stations or move one into a vacant bay. The route search checks all 2,520 assignments of five operations to seven bays with fixed input and finish points. It minimizes aisle distance, breaking ties by moving fewer stations.

1. Select **U-shaped line**. The sample route drops from 54 to 18 meters per bundle.
2. Open the [value stream map](https://hilecuong.github.io/fabricvision-qc/production.html#vsm). Travel falls by 36 seconds per bundle, but most of the lead time is still waiting.
3. Select **Try 25% less WIP**. With 60 queued pieces instead of 80 at 71.75 pieces per hour, the estimated lead time drops from 70.98 minutes in the original setup to 53.66 minutes.

These are steady-flow estimates. Queue counts exclude pieces being processed or transported. Test whether the line can sustain throughput with smaller queues before changing the release policy. The Layout and VSM sheets in the Excel export record both scenarios.

### Try a line balance

Start with [Next shift](https://hilecuong.github.io/fabricvision-qc/production.html#planner). Can five operators deliver 640 first-pass pieces with 20 minutes of downtime? The planner compares the current setup, one adjacent task transfer and one extra staffed station. It uses the shift's first-pass yield and ranks only options that meet the target within the overtime limit. The Excel export includes the assumptions and all three options.

Set **Max transfer** to zero if the work cannot move. Try increasing the overtime limit from 60 to 70 minutes and watch how the lowest-cost option changes. The estimates exclude changeover costs and assume the same yield and pace during overtime.

Open the production dashboard and click **Apply transfer**. In this five-station example, moving eight seconds of preparation from Collar to Shoulder reduces the longest cycle from 48 to 40 seconds. Theoretical capacity rises from 75 to 90 pieces per hour. The recorded hourly counts stay unchanged.

The example assumes the task can move without extra handling, training or equipment. A real trial would need to verify those assumptions and check output, quality and operator comfort.

- Change the hourly counts or shift target to see the gap and required pace.
- Enter five observations in **Time study**. The standard minute value includes an allowance on normal time. Apply the result to a station to see whether the bottleneck moves.
- Compare rework costs at two defect rates. The calculation assumes one repair per failed unit and excludes scrap and returns.
- **Export Excel** saves a snapshot of the shift, balance, time study and rework calculations. Reset restores the example.

All production figures are simulated. No private QC records are loaded. Run `node tests/production.cjs` with Playwright and Chromium to check the scenario.

### [Review time](https://hilecuong.github.io/fabricvision-qc/#review-time)

The calculator uses an earlier multi-class experiment on 473 validation images. For each tested threshold it estimates how many defective and clean units would be flagged, assuming one image per unit. It multiplies that count by the time per check and picks the fewest expected misses within the available minutes. Ties go to the shorter review time.

Changing this scenario leaves the camera threshold alone. The estimates depend on the assumed defect rate and need a timed trial on the line.

</details>

## Run locally

Open `index.html` for the sample workflow. For camera access, run `python -m http.server 8000 --bind 127.0.0.1` in this directory and visit `http://127.0.0.1:8000/live.html`.

The review and planning logic lives in `inspection.js`. The example images are in `samples/`, their predictions in `samples.js`, and the Excel chart templates in `pareto-workbook.js`.

The changeover calculations live in `changeover.js`. Run `node --test tests/changeover.test.cjs` with Node 22 or later. The browser tests use Playwright and Chromium. Run each script from the repository root.

```sh
node tests/review.cjs
node tests/production.cjs
node --test tests/flow.test.cjs
node tests/staffing.cjs
node tests/quality.cjs
node tests/improvement.cjs
```

## Archived multi-class evaluation

I compared two YOLOv8n checkpoints on the same 475 FabriD test images using a confidence threshold of 0.05. The dataset contained 337 defective images and 138 clean images.

| Test result | Original | Fine-tuned |
|---|---:|---:|
| Defective images flagged for inspection | 323/337 | 313/337 |
| Clean images flagged for inspection | 50/138 | 47/138 |
| Small defects correctly localized at IoU >= 0.50 | 329/749 | 332/749 |
| Small defects correctly localized at IoU >= 0.75 | 116/749 | 116/749 |

Small defects occupy less than 1% of the image area. An image is flagged when the detector produces at least one box. Localization also requires the correct class and sufficient overlap with the reference box.

I retained the original checkpoint for screening. The candidate avoided three unnecessary reviews of clean images but missed ten more defective images. Inspection workload and missed defects should be monitored together. These figures come from a public dataset. Factory throughput and labor savings have yet to be measured on a production line.

[View comparison counts](model-comparison.json)

## Downloads and experimental results

- [Windows inspection app](FabricVision-Windows.zip). Extract the archive, open FabricVision-Demo/FabricVision-Crystal and run Mo-FabricVision.cmd. Includes Python source, trained weights, sample fabric images, a sample video, and the training report. Private QC sync requires separate local configuration.
- [Experiments, predictions, notebooks and webcam benchmark](FabricVision-Experiments.zip). Extract alongside the Windows package. Run `node Trial/review-budget.cjs` to reproduce the review-budget comparison from saved predictions. For fresh inference, supply the prepared FabriD splits via FABRID_DATA and extract weights/best.pt from the Windows app's FabricVision_full_results.zip to YOLO-finetune/original.pt.
- [Small-defect review results](review-budget-results.json). On the previously inspected FabriD test split, a second pass on flagged images localized 356/749 small defects versus 329/749 for the baseline. It added 182 proposed boxes; review time still needs to be measured.
- [Missing-yarn experiment](yarn-review-results.json). A rotated second pass raised small missing-yarn matches from 4/33 to 6/33, while missing-yarn boxes on clean images rose from 51 to 145. The live demo uses the original model.
- FabriD v5 sample images and annotations: Sabbir Ahmed et al., [dataset and license](https://data.mendeley.com/datasets/vncdwps24r/5). Video credits accompany the Windows demo. See [webcam and model notices](webcam-notices.txt).

### Dashboard delivery

Edit `_dashboard/home.html` and the source CSS/JS files, then run `node _dashboard/build.cjs`. Commit the generated index.html with the source changes. Use `node _dashboard/build.cjs --check` to check for drift. The static build keeps CSS order and runs the original scripts in sequence after the markup. Only the three inspection images are requested separately on first load.

On HTTPS the service worker keeps the public home page and three sample images for return visits, refreshing them in the background. Reload for updates. Staff pages, Supabase, exports, camera and other tools are outside that cache. Offline coverage is limited to the home page and those images.

Run `node tests/dashboard-speed.cjs` for fresh mobile contexts or `node tests/dashboard-cache.cjs` for return and offline checks. FV_PAGES=1 targets the public site. FV_THROTTLE=1 adds 100 ms latency, 4 Mbps download and 4x CPU slowdown in the speed test. Ready measures navigation to two animation frames after DOMContentLoaded. DNS is included. The test verifies all three links and starts the tour.

### Sample inspection and Pareto
Samples D–I are selected FabriD v5 test images by Sabbir Ahmed et al. ([source](https://data.mendeley.com/datasets/vncdwps24r/5), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The thumbnails are resized. Blue dashed outlines come from the reference annotations. A–C retain the original hole screening demo. The additional samples use saved 640 px ONNX predictions. The review slider can raise the stain cutoff above its floor of 0.86.

The stain threshold was selected on 473 validation images by maximizing F1 among cutoffs with at least 90% precision and five matches. On 475 test images, 17 stain boxes matched 146 reference regions with zero unmatched predictions (11.6% recall, 17/17 precision). Matches are one-to-one at IoU ≥ 0.50, up to three predictions per class. Missing yarn and needle marks did not meet the validation precision requirement and are manual QC categories. These results do not measure live camera performance.

The example Pareto counts one primary label per rejected sample. Its mix is deliberately selected for demonstration. It does not estimate factory defect rates or change saved reviews. Saving a QC decision returns to the reviewer chart.
