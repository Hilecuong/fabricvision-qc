# Quality investigation

This stand-alone scenario starts with the twelve simulated lots in the root quality.js sample function. Each NG is a defective unit, regardless of how many faults it contains. No cause breakdown was observed. The three failure modes and all labor, scrap and risk inputs are practice assumptions.

## Decisions and limits

- The p-chart uses a fixed prior period. Divide total defective units by total inspected units (300 / 10,000). For each sample of n comparable, independent units, plot NG / n against p ± 3√(p(1−p)/n), clipped to [0,1]. Small expected counts can make normal limits unreliable. A signal prompts investigation. It does not establish causation or determine lot acceptance.
- The risk priority number is severity × occurrence × detection difficulty. Integers range from 1 to 10. Larger D means harder detection. S ≥ 8 triggers a separate escalation in this example. Ratings and this escalation rule are illustrative. Changing the inspection method keeps severity fixed.
- A reviewer confirms a possible cause with at least one Why and supporting evidence. Verification requires confirmation, containment, corrective action, owner, due date, acceptance criterion and follow-up evidence. Text completeness is checked. The reviewer judges whether evidence is valid and meets the criterion. Editing the case reopens verification.
- Repair labor = repaired pieces × minutes per repair × hourly USD / 60. Scrap = scrapped pieces × net loss per unit. Round components to cents. Count a piece once. Unassigned units carry no estimated cost yet.
- Edits last until reload, with up to 100 undo steps. Print the selected case before leaving. The NCR link opens the existing workflow separately. No records are sent or saved automatically.

## Run from the worktree root

Use Node 22+ with Playwright available to Node. Set CHROME_PATH to a Chromium executable if needed. FV_SHOTS optionally points to an external folder for screenshots and the sample PDF. Run UI tests before starting the preview because both use port 8715.

```sh
node --test tests/quality-engineering/unit.test.cjs
node tests/quality-engineering/ui.cjs
node tests/quality-engineering/server.cjs
```

Open http://127.0.0.1:8715/modules/quality-engineering/ . For integration, add a relative link to modules/quality-engineering/index.html next to Quality control in the root navigation.

## Demo trong một phút

1. 0–10 giây. Chỉ vào điểm L08. Có 24 sản phẩm lỗi trên 300, cao hơn giới hạn 5,95%. Mở danh sách để so với L03 rồi trở về L08.
2. 10–25 giây. Chọn Missed hole, bấm Try better detection. D giảm từ 4 xuống 2, RPN dự kiến từ 160 xuống 80. Mức nghiêm trọng vẫn là 8. Bấm Undo để so lại.
3. 25–40 giây. Chọn Measurement, giải thích cách cho hai người kiểm độc lập cùng bộ mẫu. Trong 5 Whys, chỉ xác nhận khi có bằng chứng. Thử Verify action để thấy điều kiện còn thiếu.
4. 40–60 giây. Chỉ ra 18 sản phẩm sửa mất 9 USD, 6 phế phẩm mất 24 USD. Chọn Print A3 để xem báo cáo. Đóng cửa sổ in rồi bấm Reset.

## English walkthrough

“This simulated lot has 24 defective pieces out of 300. That’s eight percent, above the control limit. I’d investigate before deciding what to do with the lot. One risk is that inspectors might miss small holes. If better lighting makes holes easier to see, the projected risk score drops from 160 to 80. The consequences of missing a hole are still serious. To test the idea, I’d ask two inspectors to check the same marked samples independently under both lighting conditions. I’d record the results before verifying the action. Here, repair labor and scrap add up to 33 dollars. I can print this summary for the shift meeting.”
