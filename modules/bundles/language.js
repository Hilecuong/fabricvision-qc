"use strict";
const vietnamese = {
  "Bundle tracking · FabricVision": "Theo dõi bó hàng · FabricVision",
  "Inspection": "Kiểm vải",
  "QC records": "Sổ kiểm hàng",
  "Planning": "Kế hoạch",
  "WO-2027-001　 /　 LOT L01": "WO-2027-001　 /　 LÔ L01",
  "Bundle tracking": "Theo dõi bó hàng",
  "Sportswear tee　·　Size M　·　40 bundles of 25 pieces": "Áo thể thao · Cỡ M · 40 bó, mỗi bó 25 chiếc",
  "Demo clock": "Giờ mô phỏng",
  "+15 min": "+15 phút",
  "Try a quality hold": "Thử tạm giữ bó lỗi",
  "Try B003 →": "Mở B003 →",
  "Compare stations ↓": "So sánh công đoạn ↓",
  "How the measures work": "Cách tính các chỉ số",
  "WIP counts all unfinished pieces, including holds. A delay starts 30 minutes after dispatch without receipt. Fabric first-pass yield counts bundles passing the first fabric check divided by those checked. Rechecks do not change it.": "Hàng dở dang gồm tất cả sản phẩm chưa hoàn thành, kể cả hàng đang tạm giữ. Bó đã chuyển từ 30 phút mà chưa có người xác nhận nhận hàng được tính là trễ. Tỷ lệ đạt lần đầu bằng số bó đạt ngay lần kiểm vải đầu tiên chia cho số bó đã kiểm. Kiểm lại không làm thay đổi tỷ lệ này.",
  "Lead time runs from first receipt to packing completion. Throughput uses completed pieces since the earliest receipt. On-time completion counts finished bundles packed by 16:00 divided by finished bundles. The simulation advances one minute per action or 15 minutes manually.": "Thời gian hoàn thành tính từ khi nhận bó đến khi đóng gói xong. Năng suất tính theo số chiếc đã đóng gói từ lúc nhận bó đầu tiên đến hiện tại. Tỷ lệ đúng hạn tính trên các bó đã hoàn thành, với hạn đóng gói là 16 giờ. Mỗi lần ghi thao tác, đồng hồ tăng 1 phút. Bấm +15 phút để mô phỏng thời gian chờ.",
  "Bundle register": "Danh sách bó hàng",
  "Scan QR": "Quét mã QR",
  "Bundle ID": "Mã bó hàng",
  "Enter ID, e.g. B003": "Nhập mã, ví dụ B003",
  "Find": "Tìm",
  "Filter bundles": "Lọc theo trạng thái",
  "All bundles": "Tất cả bó hàng",
  "Delayed": "Trễ",
  "Quality hold": "Tạm giữ",
  "Waiting": "Chờ nhận",
  "Processing": "Đang làm",
  "Ready": "Sẵn sàng chuyển",
  "Completed": "Hoàn thành",
  "Recheck": "Chờ kiểm lại",
  "Bundle": "Mã bó",
  "Station": "Công đoạn",
  "Wait": "Đã chờ",
  "Status": "Trạng thái",
  "Event CSV ↓": "Nhật ký CSV ↓",
  "Reset demo": "Đặt lại bản thử",
  "Digital bundle card": "Phiếu bó hàng",
  "Enlarge and print QR label": "Phóng to và in tem QR",
  "Movement & QC history": "Lịch sử giao nhận và kiểm hàng",
  "Station handoffs": "Giao nhận giữa các công đoạn",
  "Transfer CSV ↓": "Giao nhận CSV ↓",
  "Choose a station to open its longest outstanding transfer. Bars show waiting bundles, with delays in orange.": "Chọn công đoạn để mở bó chờ lâu nhất. Thanh màu thể hiện số bó chờ nhận. Phần màu cam là số bó đã trễ.",
  "Times run from dispatch to receipt, including travel. A transfer is late at 30 minutes. Averages and late receipts include completed transfers only.": "Thời gian giao nhận tính từ khi chuyển đến khi xác nhận đã nhận, gồm cả thời gian vận chuyển. Từ 30 phút trở lên tính là trễ. Thời gian trung bình và số lượt nhận trễ chỉ tính các lượt đã nhận.",
  "Simulated order · Saved in this browser only. QR labels identify a bundle. Scanning on another device opens that device’s demo history.": "Đơn hàng mô phỏng. Dữ liệu chỉ lưu trong trình duyệt này. Mã QR dùng để tìm bó hàng. Khi quét trên máy khác, bạn sẽ thấy lịch sử riêng của máy đó.",
  "Scan a bundle": "Quét tem bó hàng",
  "Close": "Đóng",
  "Point the camera at a FabricVision label.": "Đưa tem QR của bó hàng vào giữa khung hình.",
  "Or choose a QR image": "Hoặc chọn ảnh mã QR",
  "Images stay in your browser. Scanning only opens a card.": "Ảnh chỉ xử lý trên máy này. Quét mã chỉ mở phiếu. Khi đã nhận hàng, hãy bấm Xác nhận đã nhận.",
  "WO-2027-001 · L01 · Sportswear tee · M · 25 pcs": "WO-2027-001 · L01 · Áo thể thao · Cỡ M · 25 chiếc",
  "Print label": "In tem",
  "Fabric QC": "Kiểm vải",
  "Cutting": "Cắt",
  "Printing": "In",
  "Sewing": "May",
  "Final QC": "Kiểm cuối",
  "Packing": "Đóng gói",
  "Storage unavailable. Changes stay in this tab until reload.": "Không lưu được trên máy. Nếu tải lại trang, các thay đổi sẽ mất.",
  "No matching bundles. Try All bundles.": "Không có bó phù hợp. Chọn Tất cả bó hàng để xem lại.",
  "Transfer locked until QC passes reinspection.": "Chưa được chuyển bó này. Cần xử lý lỗi và kiểm lại đạt.",
  "Packed and complete.": "Đã đóng gói xong.",
  "Corrective action": "Cách xử lý",
  "Defect": "Loại lỗi",
  "Replaced affected pieces": "Đã thay chi tiết lỗi",
  "Repaired affected pieces": "Đã sửa chi tiết lỗi",
  "Hole": "Lỗ thủng",
  "Stain": "Vết bẩn",
  "Other": "Lỗi khác",
  "OK · Pass": "OK · Đạt",
  "NG · Hold": "NG · Tạm giữ",
  "Record rework": "Ghi nhận đã xử lý",
  "Recheck OK · Release": "Kiểm lại đạt · Bỏ giữ",
  "Still NG": "Vẫn lỗi · Giữ lại",
  "Confirm receipt": "Xác nhận đã nhận",
  "Complete packing": "Đóng gói xong",
  "Review a fabric sample →": "Kiểm tra mẫu vải →",
  "Use a demo decision below or link a saved inspection.": "Chọn kết quả kiểm bên dưới hoặc lấy kết quả từ trang kiểm vải.",
  "Shift ended. Export and reset the demo.": "Hết ca. Hãy tải báo cáo rồi đặt lại bản thử.",
  "All dispatched bundles received": "Đã nhận đủ các bó đã chuyển",
  "Queue clear": "Không có bó chờ",
  "No receipts yet": "Chưa nhận bó nào",
  "Packed · pcs": "Đã đóng gói (chiếc)",
  "WIP · pcs": "Dở dang (chiếc)",
  "Quality holds": "Bó đang giữ",
  "Delayed ≥ 30 min": "Bó trễ ≥ 30 phút",
  "Fabric first pass": "Đạt lần đầu",
  "B003 is locked. Record rework, then recheck before release.": "B003 đang bị giữ. Ghi cách xử lý rồi kiểm lại. Chỉ chuyển khi đã đạt.",
  "Choose NG · Hold on B003 to open a report and block transfer.": "Mở B003 rồi bấm NG · Tạm giữ để lập phiếu lỗi và chặn chuyển hàng.",
  "Send B003 to the next station, then confirm receipt.": "Chuyển B003 sang công đoạn tiếp theo. Khi hàng đến, bên nhận bấm Xác nhận đã nhận.",
  "Check the time-stamped handoff in B003’s history.": "Xem giờ giao nhận trong lịch sử của B003.",
  "Unknown bundle. Enter B001 to B040.": "Không tìm thấy bó. Nhập mã từ B001 đến B040.",
  "Reset the 40 simulated bundles and their history in this browser?": "Đặt lại 40 bó mẫu và xóa lịch sử thao tác của các bó này trên trình duyệt này?",
  "No matching label. Try a clearer image or enter the bundle ID.": "Không tìm thấy tem phù hợp. Chọn ảnh rõ hơn hoặc nhập mã bó.",
  "Camera unavailable. Choose a label image or close and type an ID.": "Không mở được camera. Chọn ảnh tem hoặc đóng cửa sổ để nhập mã bó.",
  "Scanner unavailable. Close and retry or enter a bundle ID.": "Chưa tải được bộ quét. Đóng rồi thử lại hoặc nhập mã bó.",
  "Reading label…": "Đang đọc tem…",
  "Could not read the image. Try PNG or JPEG.": "Không đọc được ảnh. Hãy thử ảnh PNG hoặc JPEG.",
  "B003 needs a fresh fabric check. Reset the demo and save a new review.": "B003 cần kết quả kiểm vải mới. Đặt lại bản thử rồi lưu kết quả kiểm mới.",
  "Pass": "Kiểm đạt",
  "Hold": "Tạm giữ",
  "Rework": "Đã xử lý",
  "Release": "Kiểm lại đạt, bỏ giữ",
  "Fail again": "Kiểm lại vẫn lỗi",
  "Receive": "Đã nhận",
  "Received": "Đã nhận",
  "Send": "Đã chuyển",
  "Finish": "Làm xong",
  "Lot L01": "Lô L01",
  "AI flagged": "AI báo lỗi",
  "No flag": "AI không báo lỗi",
  "Order": "Đơn hàng",
  "Lot": "Lô",
  "Pieces": "Số chiếc",
  "Time": "Giờ",
  "Action": "Thao tác",
  "Report": "Phiếu lỗi",
  "Note": "Ghi chú",
  "From": "Nơi chuyển",
  "To": "Nơi nhận",
  "Sent": "Giờ chuyển",
  "Minutes": "Số phút",
  "Delay 30+ min": "Trễ từ 30 phút",
  "As of": "Giờ báo cáo",
  "Yes": "Có",
  "No": "Không",
  "Size": "Cỡ",
  "Waiting minutes": "Số phút chờ",
  "Open NCR": "Phiếu lỗi đang mở",
  "Register": "Danh sách",
  "History": "Lịch sử",
  "Transfers": "Giao nhận"
};
const languageKey="fv.bundles.language";
const languageURL=new URL(location.href);
let vi=languageURL.searchParams.get("lang")==="vi";
try{
  if(!languageURL.searchParams.has("lang"))vi=localStorage.getItem(languageKey)==="vi";
  else localStorage.setItem(languageKey,vi?"vi":"en");
}catch{}
function t(text){
  return vi&&Object.hasOwn(vietnamese,text)?vietnamese[text]:text;
}
function noteText(note){
  if(!vi)return note;
  return note.split(" · ").map(part=>t(part).replace(/possible holes?$/,"vùng nghi lỗ").replace("Threshold ","Ngưỡng ").replace(/^Sample /,"Mẫu ").replace(/^threshold /,"ngưỡng ")).join(" · ");
}
// Capture static labels once. Keep option values and saved events independent of display language.
const staticLabels=[];
for(const option of document.querySelectorAll("#filter option"))option.value=option.textContent;
const texts=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
while(texts.nextNode()){
  const node=texts.currentNode;
  const value=node.data.trim();
  if(Object.hasOwn(vietnamese,value))staticLabels.push(()=>node.data=t(value));
}
for(const node of document.querySelectorAll("[aria-label],[placeholder]")){
  for(const attr of ["aria-label","placeholder"]){
    const original=node.getAttribute(attr);
    if(original)staticLabels.push(()=>node.setAttribute(attr,t(original)));
  }
}
function translatePage(){
  document.documentElement.lang=vi?"vi":"en";
  document.getElementById("locale").value=vi?"vi":"en";
  staticLabels.forEach(update=>update());
}
translatePage();
