# Kết quả spike 0

Môi trường: Shuffle chạy cục bộ (lab), trang thử nghiệm Next.js tại `http://127.0.0.1:3100`, UI cũ tại `http://127.0.0.1:3001`, cửa sổ ẩn danh, tài khoản thử nghiệm không bật MFA. Không ghi giá trị cookie hay mật khẩu.

| Kịch bản | Status | Thời gian | Tên cookie | HttpOnly | Secure | SameSite | Path | Domain | Hết hạn | Ghi chú |
|---|---|---|---|---|---|---|---|---|---|---|
| Chưa đăng nhập: gọi `/api/v1/getinfo` | 401 | ~10 ms | không có Set-Cookie | - | - | - | - | - | - | success: false. Qua proxy và gọi thẳng backend đều 401 (kiểm tra bằng curl). |
| Đăng nhập thành công | 200 | ~100-125 ms | `session_token`, `__session` | Có (cả hai) | Không đặt | Không đặt | / | 127.0.0.1 | 2026-12-10T10:55:10.579Z | success: true. Backend tự đặt cookie bằng Set-Cookie. |
| getinfo ngay sau đăng nhập | 200 | 17-69 ms | `session_token`, `__session` | Có | Không đặt | Không đặt | / | 127.0.0.1 | như trên | success: true. |
| Tải lại trang sau đăng nhập | 200 | - | giữ nguyên | - | - | - | - | - | - | Phiên còn hiệu lực sau reload (quan sát của chủ dự án). |
| UI cũ (127.0.0.1:3001) có thấy phiên | - | - | dùng chung | - | - | - | / | 127.0.0.1 | - | Có. Cookie gắn theo tên máy, không theo cổng. `localhost` và `127.0.0.1` là hai host khác nhau. |
| Đăng xuất | 200 | ~35-38 ms | `session_token`, `__session` bị xóa | - | - | - | / | 127.0.0.1 | - | Phản hồi: success false, reason "Not logged in" dù request có header Cookie. Set-Cookie xóa cookie; getinfo sau đó trả 401. |
| Phiên hết hạn | chưa thử | - | - | - | - | - | - | - | - | Chưa kiểm tra. Chỉ ghi nhận giờ hết hạn của cookie phiên. |

Cookie khác quan sát được trên 127.0.0.1: `drift_aid`, `driftt_aid` (không HttpOnly, hết hạn 2028-01-14).

## Quan sát chính
1. Proxy cùng origin (Next rewrites) đủ để đăng nhập, giữ phiên và đăng xuất; không cần lưu token ở client.
2. Cookie phiên là HttpOnly. Secure và SameSite không được backend đặt.
3. Trường success của logout không đáng tin để quyết định kết quả; xác nhận bằng getinfo.
4. Hai giao diện chạy song song cùng tên máy dùng chung phiên.
5. UI cũ có mã gọi `window.drift`; cookie `drift_aid`/`driftt_aid` nghi của widget bên thứ ba. Cần xác minh trước khi kết luận.

## Chưa xác minh
- Backend có kiểm tra CSRF (token hoặc Origin/Referer) cho thao tác thay đổi dữ liệu hay không.
- CORS của backend.
- Hành vi khi phiên hết hạn thật phía máy chủ.
- Hành vi cookie khi chạy sau HTTPS và reverse proxy.
- Nguồn đặt cookie `__session` và nơi UI cũ tải mã Drift.

## Bổ sung: kiểm tra bên thứ ba và nguồn gốc UI cũ
- Gói JS của image giao diện đang chạy có mã dựng thẻ script tới js.driftt.com. Khi tải UI cũ (một trang, một lần), không thấy request nào tới Drift và không có tên miền nào khác 127.0.0.1. Mã nạp tồn tại nhưng không chạy trong thử nghiệm này; điều kiện kích hoạt chưa xác minh.
- Cookie drift_aid và driftt_aid vẫn xuất hiện; thành phần đặt chúng chưa xác minh.
- Giao diện mới không dùng widget bên thứ ba và sẽ có CSP chặn kết nối ngoài origin.
- Image giao diện đang chạy build 2026-09-28; mã nguồn clone có commit 2026-11-18. Cần thử API thực tế thay vì chỉ đọc mã.
