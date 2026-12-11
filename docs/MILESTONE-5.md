# Cột mốc 5 — Chi tiết execution và Abort an toàn

## Thay đổi

- Trang lịch sử và chi tiết execution có liên kết mở workflow editor.
- Dialog xác nhận Abort hiển thị tên workflow, `executionId` và cảnh báo lượt chạy sẽ dừng ngay; xác nhận gửi `POST` với `Accept: application/json`.
- Kết quả action được duyệt JSON đệ quy và che giá trị của các khóa nhạy cảm trước khi cắt còn tối đa 2000 ký tự và hiển thị.
- `execution.authorization` tiếp tục không được hiển thị hoặc ghi log.
- Chuỗi dialog và liên kết editor có bản dịch tiếng Việt và tiếng Anh.

## Kiểm tra

- `npm run typecheck` trong `ui/`: exit 0.
- `npm run lint` trong `ui/`: exit 0.
- `npm run build` trong `ui/`: exit 0.
