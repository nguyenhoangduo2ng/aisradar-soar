# Cột mốc 7 — Cài đặt tổ chức, thành viên và AGPLv3

## Thay đổi

- Thêm trang `/settings` hiển thị hồ sơ tài khoản, tổ chức hoạt động và thành viên.
- Parser chỉ giữ các trường hồ sơ/thành viên được cho phép; không đưa metadata nhạy cảm từ API vào model giao diện.
- Hỗ trợ xác nhận chuyển tổ chức qua `POST /api/v1/orgs/{id}/change` và tải lại trang sau khi thành công.
- Thêm liên kết tới giao diện quản trị cũ `/admin` cho các thao tác quản trị nâng cao.
- Hiển thị ghi nhận Shuffle, thông tin GNU AGPLv3 và liên kết tới kho mã nguồn Shuffle/AISRadar SOAR.
- Bổ sung mục điều hướng, bản dịch tiếng Việt/Anh và route `/settings` qua Nginx Gateway.
