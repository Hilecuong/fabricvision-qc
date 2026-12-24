# QC Records · Database & Traceability

A local inspection register for FabricVision. Run `node tests/database/server.cjs` at the worktree root and open [QC Records](http://127.0.0.1:8714/modules/database/). Ctrl+C stops the local server. For integration, place a link to `modules/database/index.html` next to **Download review CSV** on the home page. The module depends on the existing ../../xlsx.js writer. It does not change the inspection page or read its browser storage.

## What persists

IndexedDB stores one register per browser profile and origin (protocol, host and port). The laptop demo and GitHub Pages are separate. All pages on the same origin share the browser's storage permissions. Data is not synchronized, encrypted by this application or protected by user roles. Do not enter names, personal information or confidential factory data. Use **Back up all (JSON)** before changing origins, clearing browser data or switching devices. The register switches to a visibly marked temporary mode if opening IndexedDB fails. Private sessions may delete records on close.

One business key combines inspection date, lot, shift and sample. Lot, shift and sample keys ignore case. Use different sample IDs for distinct physical pieces. A correction requires a reason, keeps the original AI evidence and appends a new decision event. Undo records another event. This history is for review, not tamper-proof auditing. A revision number checked in the write transaction prevents stale tabs from overwriting newer changes. Reload a stale tab before retrying. A failed batch transaction rolls back all its rows.

The inspection date is supplied by the reviewer. When the source has no date, the preview offers today's local date. Verify it before import. History times are when the review or correction was saved to this register. The workbook expresses these timestamps in UTC. Imported source labels and “Model vs QC” describe the original file, not a recomputed assessment after correction.

## Files

- Download **Excel template** and fill the first sheet. Use text cells for lot and sample codes such as 0007. Date, Lot, Shift, Sample and QC decision are required after preview defaults. For NG supply QC defect type. OK clears that field. Model decision accepts Yes, No, Unknown or the original web labels. Confidence threshold is optional from 0 to 1. Dataset image, Dataset label and Model vs QC are optional source fields.
- **Import Excel / CSV** works with the current home page review CSV, UTF-8 comma-delimited text and standard .xlsx files. Use exact template headings, in any order. Import reads the first worksheet only. It supports inline and shared strings, ordinary numeric cells and whole Excel 1900-system dates. No .xls, VBA, formulas, encrypted archives, 1904 dates or ZIP64. Use a current browser with DecompressionStream for compressed files. Text codes already converted to numbers in Excel cannot recover leading zeros.
- Verify proposed rows before saving. Up to 100 rows are shown with errors first. Errors block the batch. Identical records are skipped. Conflicting records must be reviewed in the register or fixed in the source. Import limits are 4 MiB per CSV/XLSX, 12 MiB for selected expanded XML parts, 256 archive entries and 5,000 records total. Export smaller filtered batches if an Excel workbook exceeds the import limit.
- CSV and Excel export all filtered pages. CSV quotes fields, prefixes risky formula-like text with an apostrophe and includes a UTF-8 BOM. Excel uses text cells for codes. **Records** contains the current state, **History** lists changes with record IDs, and **Summary** contains indicators and a Pareto table. Importing these files creates fresh history. Use the version 1 JSON backup for restoration including IDs and history. The 20 MiB backup covers the full register independent of filters. Restore and clear require explicit confirmation and replace all data in this register.
- NG rate = current NG / current reviews. A zero denominator is shown as a dash. Pareto counts one defect per NG, sorted by frequency. The graph shows up to six types with cumulative share over all NG. “Flagged but OK” counts model flags with current OK decisions. This is a disagreement, not verified false-positive ground truth.

## Demo tiếng Việt

1. Bấm **Load demo lots → Import records**. Có 8 lượt mô phỏng. Nếu đã nạp, chọn **Clear filters**. Không xóa dữ liệu đang có để thử.
2. Chọn **L08**. Nếu chỉ dùng dữ liệu demo, có 5 lượt, 3 NG, tỷ lệ 60%. Hai lỗi Hole chiếm 2/3 lượt NG. Chọn ca A để xem 3 mẫu, rồi chọn All shifts.
3. Chọn **M001**. Máy đánh dấu nhưng QC chọn OK. Bấm **Correct decision**, chọn NG và gõ Hole, điền lý do giả lập rồi **Save review**. Tỷ lệ chuyển thành 80%. Bấm **Undo change → Confirm undo** để về 60%. Cả hai lần đổi vẫn còn trong lịch sử.
4. Bấm **Export Excel** để mở ba sheet. **Back up all (JSON)** giữ cả lô L09 dù đang lọc L08.
5. Muốn thử dữ liệu từ trang chủ, ghi OK/NG rồi bấm **Download review CSV**. Vào **Import Excel / CSV**, chọn file, kiểm tra ngày, điền lô và ca còn thiếu. Xem số dòng hợp lệ trước khi xác nhận.

## English walkthrough

“Suppose a supervisor asks which samples failed in lot L08. I can filter the register by lot and shift. In this example, three of five pieces failed, and two of those had holes. Here’s an interesting case. The model flagged this sample, but the inspector accepted it. If a second inspection changes the decision, I record the reason. The failure rate updates immediately. I can undo that change and still see both decisions in the history. I can also export the lot to Excel for the shift meeting. This prototype stores records in one browser, so a factory rollout would need shared storage, access controls and a backup policy.”

## Verification

Node 22+ and Playwright with Chromium. Set CHROME_PATH and NODE_PATH as necessary. Stop the manual server on port 8714 first. Tests use a new browser context and simulated records. FV_SHOTS can point to a folder outside the repository.

```powershell
node --test tests/database/unit.test.cjs
node tests/database/ui.cjs
node tests/review.cjs
node tests/quality.cjs
```

Optional independent Excel checks use Python with openpyxl and XlsxWriter. Use the following in place of the ordinary UI run.

```powershell
$env:FV_SHOTS = Join-Path $env:TEMP "fv-qc-check"
python tests/database/excel_check.py $env:FV_SHOTS
$env:FV_EXCEL_TEST = '1'
node tests/database/ui.cjs
python tests/database/excel_check.py $env:FV_SHOTS verify
```
