# Mốc 1A — khung ứng dụng và đăng nhập

## Phạm vi

- Khung ứng dụng có sidebar, header, chuyển giao diện sáng/tối và chọn tiếng Việt/English.
- `/` chuyển tới `/dashboard`; `/dashboard` chỉ là trang giữ chỗ, được bảo vệ bằng `GET /api/v1/getinfo`.
- `/login` gửi `POST /api/v1/login` với JSON `{ username, password }` và credentials cookie.
- Đăng xuất gửi `POST /api/v1/logout`, sau đó xác nhận phiên bằng `GET /api/v1/getinfo`; không dùng trường `success` của phản hồi logout.
- Các reason `MFA_REDIRECT`, `MFA_SETUP`, `SSO_REDIRECT` được báo là chưa hỗ trợ. Không có SSO, MFA hoặc đăng ký.
- Chỉ theme và ngôn ngữ được lưu ở localStorage với key `aisradar.theme` và `aisradar.locale`. Token và mật khẩu không được lưu.

## Nguồn thiết kế được sao chép

Đã đọc `~/ref/ARTEX-Frontend-UXUI/HUONG-DAN-TICH-HOP.md`; chỉ sao chép file cần dùng từ `design-system/`, không sao chép `frontend/`.

| Nguồn | Đích |
| --- | --- |
| `design-system/src/app/globals.css` | `ui/src/app/globals.css` |
| `design-system/src/components/ui/button.tsx` | `ui/src/components/ui/button.tsx` |
| `design-system/src/components/ui/input.tsx` | `ui/src/components/ui/input.tsx` |
| `LICENSE-FRONTEND-MIT.txt` | `ui/LICENSES/LICENSE-FRONTEND-MIT.txt` |

Stylesheet đã được thu gọn để chỉ giữ token và style cần thiết; các preset và component nguồn không dùng không được chép. Không còn nhãn ARTEX/AIS CYBER SECURITY, key `artex.*` hoặc URL ngoài trong `ui/src/`.

## Gói npm được thêm

Ngày phát hành đối chiếu với metadata npm (UTC); tất cả đều không muộn hơn `2026-11-26 03:46 UTC`.

| Gói | Phiên bản | Phát hành |
| --- | --- | --- |
| `@base-ui/react` | `1.9.0` | 2026-10-09 |
| `@tailwindcss/postcss` | `4.3.5` | 2026-11-06 |
| `class-variance-authority` | `0.7.1` | 2024-11-26 |
| `clsx` | `2.1.1` | 2024-04-23 |
| `eslint` | `9.39.5` | 2026-07-10 |
| `eslint-config-next` | `16.4.6` | 2026-11-09 |
| `geist` | `1.9.2` | 2026-11-06 |
| `lucide-react` | `1.80.0` | 2026-11-25 |
| `next-themes` | `0.4.6` | 2025-03-11 |
| `postcss` | `8.5.33` | 2026-11-13 |
| `radix-ui` | `1.8.1` | 2026-10-12 |
| `sonner` | `2.0.8` | 2026-08-09 |
| `tailwind-merge` | `3.7.1` | 2026-11-19 |
| `tailwindcss` | `4.3.5` | 2026-11-06 |
| `tw-animate-css` | `1.4.0` | 2025-09-24 |
| `zustand` | `5.1.0` | 2026-11-06 |

ESLint 10 chưa tương thích với peer range của các plugin ESLint đi cùng `eslint-config-next@16.4.6`; dùng ESLint 9 để giữ dependency tree hợp lệ. npm đánh dấu `eslint@9.39.5` là deprecated; cần nâng đồng bộ Next và plugin ESLint ở lần cập nhật phụ thuộc sau.

## CSP và việc cần siết trước production

`next.config.ts` giữ nguyên rewrite `/api/v1/:path*` và thêm `Content-Security-Policy-Report-Only`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`. CSP cho phép same-origin, frame ancestor `none`, inline script/style cần cho Next và `next-themes`; `'unsafe-eval'` chỉ có ở môi trường development. Chế độ Report-Only không chặn request và không phải hàng rào bảo vệ.

Trước production:

1. Thu thập và xử lý CSP violation; sau khi kiểm chứng, chuyển sang enforcement. Thay `'unsafe-inline'` bằng nonce/hash được cấp và truyền đúng vào script Next/theme; không cho phép `'unsafe-eval'` ở production.
2. Xác minh cookie phiên qua HTTPS và reverse proxy; backend cần đặt `Secure`, `HttpOnly`, `SameSite` phù hợp và phạm vi `Path`/host đúng. Spike 0 ghi nhận `HttpOnly`, nhưng `Secure` và `SameSite` chưa được backend đặt trong môi trường thử nghiệm.
3. Xác minh và triển khai bảo vệ CSRF cho thao tác thay đổi dữ liệu, giới hạn tốc độ đăng nhập, hết hạn/thu hồi phiên, và cấu hình tin cậy proxy/host.
4. Kiểm tra CSP/header thực tế tại hostname production; `frame-ancestors 'none'` hiện chỉ ở Report-Only nên chưa ngăn nhúng trang.

## Kiểm tra

Mốc được kiểm tra bằng `npm run typecheck`, `npm run lint`, `npm run build` trong `ui/`. Chưa thử giao diện trên trình duyệt hoặc luồng đăng nhập/logout với backend đang chạy; hành vi MFA/SSO, CSRF và cookie trong HTTPS production chưa được xác minh.
