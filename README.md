# FabricVision

FabricVision is a personal project for fabric inspection and production analysis. It brings defect review, traceability and industrial engineering tools into an English/Vietnamese dashboard.

[Live demo](https://hilecuong.github.io/fabricvision-qc/) | [Detailed guide and results](GUIDE.md)

## Architecture

The static browser application uses HTML, CSS and JavaScript. The home page is built from `_dashboard/`; inspection, live camera, planning, quality and bundle workflows use root scripts and `modules/`. A separate Python/Streamlit inspection application is distributed with the project. Supabase supports optional staff and operations workflows; see [server setup](server/README.md).

The dashboard includes tracking, production planning and Gantt views, a digital twin, line balancing, SMV, OEE, SMED, VSM, layout, SPC, Pareto, NCR, CAPA, FMEA, QR bundles and spreadsheet exports.

## Run locally

From the repository root, run `python -m http.server 8000 --bind 127.0.0.1`, then open `http://127.0.0.1:8000/`. Use localhost or HTTPS and grant camera access for live inspection.

For staff and operations, copy `modules/bundles/staff-config.example.js` to `modules/bundles/staff-config.js` and configure the project URL and publishable key. The local file is ignored by Git. Browser configuration is visible to users; never put a service role key or password there. Follow [server/README.md](server/README.md) for database and access setup.

## Data and limitations

Production and layout examples are simulations, not measured factory improvements. The archived evaluation compares two checkpoints on 475 public FabrID test images: the original flagged 323 of 337 defective images, and the fine-tuned model flagged 313. See [GUIDE.md](GUIDE.md) for methods, attribution and limitations. Predictions require human review; throughput and savings have not been validated on a production line.

## Tests

Unit and browser regression commands and prerequisites are documented in [GUIDE.md](GUIDE.md). Browser tests require Node.js, Playwright and Chromium; the archived evaluation is not a substitute for a new test run or a factory trial.

Run `node --test "tests/**/*.test.cjs"` for unit tests. The staff workflow test (`node tests/staff-ui.cjs`) uses isolated browser sessions with a local PostgreSQL-compatible database and simulated sign-in. It checks QR routing, permissions and QC history. A separate transaction on Supabase verified camera metadata and bundle isolation, then rolled back. A physical phone-to-laptop trial is still pending.
