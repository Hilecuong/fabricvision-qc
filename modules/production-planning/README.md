# Production planning and Gantt chart

This FabricVision exercise asks whether changing the sewing sequence can avoid overtime. The four orders and both lines are invented. No customer data is stored or sent to a server.

## Launch and integration

Open index.html here directly or serve the repository root with `python -m http.server 8713 --bind 127.0.0.1` and visit [the planner](http://127.0.0.1:8713/modules/production-planning/). Keep ../../xlsx.js in place. After review, the integration branch can add a link to `modules/production-planning/index.html` from production.html next to Next shift. No build or database is needed.

## Model

- Schedule up to 50 orders across 30 consecutive identical day shifts. D1 is the first production day. Time is an integer number of minutes from D1 midnight. Local time zones, daylight saving and calendar dates do not affect results. Shift start, lunch and end must be in the same day. OT may extend to midnight.
- Defaults are 08:00–17:00, lunch 12:00–13:00, two five-person lines at 60 gross pieces/hour with 95% first-pass yield. A starts on Tee, B on Polo. Switching to Tee uses 20 minutes and switching to Polo uses 30. These are example inputs. The default 45,000 VND/person/hour follows the Next shift demo.
- Gross starts = ceil(good pieces × 100 / FPY percent). Sewing minutes = ceil(gross starts × 60 / hourly rate). FPY is an estimate applied once. The model assumes stable pace and no extra repair work. It does not guarantee actual good units.
- Both setup and sewing wait for material and an eligible line. One order stays on one line. A break or overnight gap pauses work. The machine retains its style between shifts. A failed allocation reserves no time. No overtime outside the configured extension. Cost is occupied OT minutes × crew × hourly rate / 60 rounded per order to the nearest VND. Regular labor, freight and penalties are excluded.
- Input order follows the list. Due date first sorts by deadline, release then ID. Group by style prefers pending orders matching a current eligible style, with the same deadline tie-break. The earliest finish wins among eligible lines, then lower OT cost, shorter setup and line A. These are greedy rules. No gap filling, global search or automatic approval. A future release can leave a line idle.
- Completion at the deadline counts as on time. Late minutes sum positive calendar differences, including nights. The due time refers to sewing completion. Unscheduled orders remain in the denominator with no implied lateness. Enabled OT is used as soon as work reaches the extension, even if the order could wait.
- The chart shows one selected day. A stripe is a break, the yellow band is potential OT, the gold lower edge indicates actual OT, S denotes setup and short bars may abbreviate the ID. Select a bar for full intervals. CSV and the Orders sheet cover all days. The workbook includes rule comparisons and assumptions. Print captures the current day and tables.

## Reproduce the example

| Sequence | OT allowed | On time | Setup min | Late min | OT min | OT cost VND |
|---|---|---|---|---|---|---|
| Input | No | 2/4 | 100 | 1625 | 0 | 0 |
| Due first | No | 3/4 | 50 | 885 | 0 | 0 |
| Input | Yes | 2/4 | 100 | 725 | 50 | 187500 |
| Due first | Yes | 4/4 | 50 | 0 | 30 | 112500 |

Grouping ties due-first in the example. To demonstrate its downside, keep only PO-101 and PO-103, set the former due at D1 15:00 and the latter at D2 15:00. With OT off, grouping favors Tee on A, saves a style change and misses the earlier Polo deadline. Due-first finishes Polo at D1 14:30 and meets both deadlines.

## Demo tiếng Việt

1. Bấm **Reset**, giữ **Input order**. Chỉ vào 2/4 đơn đúng hạn và 100 phút đổi mã.
2. Bấm **Due date first**. Hai đơn gấp lên trước. Đổi mã còn 50 phút. Chọn **PO-101** và xem **Working intervals**. Đơn này hoàn tất 08:30 ngày 2, trễ 885 phút tính cả đêm.
3. Bấm **Allow overtime**. Chọn đoạn OT của chuyền A. Đơn kết thúc lúc 17:30, sớm 15 phút. Giới hạn là 60 phút nhưng chỉ dùng 30. Chi phí bằng 5 người × 0,5 giờ × 45.000 đồng.
4. Đối chiếu bảng **Compare sequencing rules**. Nếu chỉ tăng ca theo thứ tự ban đầu, vẫn có hai đơn trễ. Dùng **Undo** hoặc **Reset**, rồi xuất **Excel workbook** khi cần.
5. **Shift & lines** chỉnh ca, tốc độ, FPY, nhân lực và chi phí. **Add order** thêm đơn. AB cho phép cả hai chuyền. None giữ đơn trong danh sách chưa xếp. Nạp lại trang sẽ mất thay đổi.

## English walkthrough

“I’m planning four orders across two sewing lines. In the original sequence, only two orders finish on time. Before asking people to work late, I’d first change the sequence. When I prioritize the earliest deadlines, setup time falls from a hundred minutes to fifty. Three orders now finish on time. This last order still needs thirty minutes after the shift ends. Without overtime, it waits overnight. If five operators stay for half an hour, the extra labor costs 112,500 dong. The order finishes at 5:30, fifteen minutes before its deadline. This is a simulation. Before recommending that plan, I’d check material availability, actual line speed and overtime approval with the supervisor.”

## Tests

From the repository root with Node 22+ run:

```sh
node --test tests/production-planning/unit.test.cjs
node tests/production-planning/ui.cjs
```

The UI test starts and closes a loopback server on port 8713. Stop any manual server using that port first. Supply Playwright via NODE_PATH if needed and CHROME_PATH for a local Chrome executable. Screenshots and a PDF go to FV_SHOTS or an OS temp directory outside the repository.
