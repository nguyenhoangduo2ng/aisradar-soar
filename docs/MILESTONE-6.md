# Cột mốc 6 — Ứng dụng tích hợp và xác thực

## Thay đổi

- Thêm trang `/apps` với tìm kiếm ứng dụng theo tên/thẻ và danh sách cấu hình xác thực tích hợp.
- Chỉ giữ metadata an toàn khi phân tích phản hồi API; giá trị `fields[].value` không được đưa vào model/state hoặc hiển thị.
- Thêm hộp thoại tạo và xác nhận xóa cấu hình; trường bí mật dùng `password` và được xóa khỏi state sau khi lưu.
- Thêm mục điều hướng, bản dịch tiếng Việt/Anh và định tuyến `/apps` tới UI qua Nginx Gateway.
