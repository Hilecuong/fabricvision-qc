# Camera Lab · hole tracking

Try the [local lab](http://127.0.0.1:8711/modules/computer-vision/) after starting the server from the worktree root in PowerShell:

```powershell
$env:FV_ISOLATED='1'
node tests/computer-vision/server.cjs
```

Use Ctrl+C to stop the loopback server. No packages are needed for this command. Opening index.html directly only supports the scripted replay. Live and file modes need HTTPS or localhost, a modern browser with workers and OffscreenCanvas, and network access for ONNX Runtime Web 1.20.1 from jsDelivr. The model comes from ../../fabricvision.onnx. Video pixels stay local. No camera opens until requested. No audio is requested or played. Closing the tab, switching sources or hiding the tab stops inspection.

Integration after approval: link to `modules/computer-vision/index.html` alongside the existing camera link. Keep the original live.html, model and [notices](../../webcam-notices.txt) intact. Test the deployed origin separately. The worker uses up to four WASM threads with cross-origin isolation and one otherwise. A static deployment without COOP/COEP must be assessed in single-thread mode.

## What is counted

The replay draws two scripted marks at 10 Hz with one spurious observation and three missing detections. Its 104 input boxes over 67 frames produce two crossings. The flash consumes an ID, so sequential event numbers and track IDs need not match.

Live preprocessing follows camera.js. The worker letterboxes the full frame or center half to 640 square with gray padding, normalizes RGB by 255 and reads the [1,8,8400] tensor. The top class must be Hole (index 1). Default threshold 0.08. NMS suppresses IoU above 0.70, keeping at most three valid boxes. The counter records this post-NMS total before collapsing overlapping boxes with nearly identical centers. Coordinates are mapped back into the full normalized video.

At most three observations are assigned to tracks one-to-one. The search maximizes matches, then minimizes cost based on predicted center distance and IoU. Size ratios and a time-dependent distance gate reject unlikely jumps. Each track needs three observations, a center on the approach side and a subsequent center beyond a band spanning 47.5%–52.5% of frame width. An ID can count once. No match for more than 900 ms of source time starts a new ID on reappearance. In reverse mode, move fabric right to left. The reset and settings controls clear IDs, totals and latency samples. Recent history is limited to ten events.

A single inference runs at a time. Video callbacks arriving while busy are skipped. A worker holds the reusable input buffer, draws and normalizes the transferred bitmap, runs ONNX and returns only box data. A session token and settings revision discard stale work. This keeps preview responsive but can miss fast-moving holes. Overlay positions describe the analyzed frame and may trail the live image. A center crossing is not a confirmed defect, a garment count or an accuracy score. Occlusions, close holes, texture, a long gap or a repeated pass can cause false counts or misses.

## Verification

Run each script separately with the manual server stopped. Node 22+ and Playwright with Chromium are used for tests. Set NODE_PATH for an external Playwright installation and CHROME_PATH to use an existing Chrome executable. FV_SHOTS selects an external screenshots directory.

```powershell
node --test tests/computer-vision/unit.test.cjs
node tests/computer-vision/ui.cjs
$env:FV_ISOLATED='0'
node tests/computer-vision/benchmark.cjs
$env:FV_ISOLATED='1'
$env:REVERSE='1'
node tests/computer-vision/benchmark.cjs
node tests/computer-vision/motion.cjs
```

The UI suite uses mock permissions, canvas streams, a deterministic test worker and a generated silent WebM. It covers replay controls, mobile layout, changing sources, late permission, blocked camera, missing model, stopping and hiding the page. Benchmark and motion run the real ONNX model with generated camera input, never a physical webcam.

### Development observations

Headless Chrome 159, eight reported logical cores. A 960×540 canvas streams the stationary sample hole.jpg at up to 30 Hz. The benchmark times the start of pixel capture through completion of the overlay draw task. It discards three warm-up updates and measures 30 per mode. Excludes camera hardware, model download and display scan-out. Runs were sequential. Results vary with CPU load.

| Server and detector | P50 ms | P95 ms |
|---|---:|---:|
| Ordinary origin, live.html | 801.5 | 973.5 |
| Ordinary origin, Camera Lab, 1 thread | 849.9 | 902.6 |
| Isolated, live.html | 732.1 | 1070.0 |
| Isolated, Camera Lab, 4 threads | 262.7 | 488.6 |

Both new modes counted zero crossings on the stationary sample. Single-thread median became slower. On a separate four-thread motion run, moving the same photo 110 pixels so only the middle bright mark crosses produced 98 post-NMS boxes in 33 updates and one crossing near normalized y=0.36. P95 was 684 ms. A wider 280-pixel sweep of the same multi-mark image produced two events and P95 659 ms. These are exploratory checks. The sub-500 ms goal is not consistently met. No independent accuracy measurement or physical camera test was performed.

Direct single-image worker checks at the default threshold produced 3 boxes on hole.jpg, 0 on clean.jpg and 2 false boxes on false-review.jpg. The detector is unchanged. The separate V83 research replay metrics do not measure this page.

## Demo 60 giây

1. Bấm **Sample replay → Play**. Quan sát số box tăng khi cùng một dấu đi qua nhiều khung hình.
2. Bấm **Pause → Next frame** khi dấu gần vạch. Vùng giữa làm giảm đếm sai do rung. Bấm **Resume**. Khi kết thúc, đối chiếu 104 box và 2 lượt.
3. Chọn **Right → left** để thử chiều ngược. Đổi hướng sẽ xóa lượt cũ.
4. Với video thật, đặt hướng trước, bấm **Open local video** hoặc **Start camera**. Để vải phẳng, đủ sáng, dịch chậm qua vạch. Bấm **Stop** để giữ số cuối và tắt camera.
5. Tách FPS video khỏi số lần AI cập nhật mỗi giây. Nói rõ số liệu thử trên máy, chưa có kiểm định độ chính xác tại xưởng.

## English walkthrough

“When one hole stays in view, the detector can draw a box around it again and again. If I counted every box, I’d overstate the number of problems. Here’s a simulated example. I give each suspected hole an ID and count it once when it moves across the center line. Watch the totals. The replay gives us 104 boxes but only two crossings. A brief false signal never gets confirmed. For a real trial, I’d fix the camera, control the lighting and compare the crossing log with an inspector’s count at different fabric speeds. I’d also track processing delay because a smooth preview can still hide missed detections.”
