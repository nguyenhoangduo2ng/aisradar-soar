# Kế hoạch chuyển đổi UI

## Mục tiêu

Giữ nguyên backend Shuffle và frontend hiện tại trong giai đoạn chuyển tiếp. Xây ứng dụng mới trong `ui/` bằng Next.js + TypeScript, áp dụng các component/token từ ARTEX design-system, rồi chuyển từng màn hình theo route. Không thay đổi service frontend cũ hoặc backend trong bước khảo sát này.

## Bảng màn hình và thứ tự đề xuất

Độ khó ước lượng theo phạm vi màn hình và phụ thuộc nghiệp vụ; cần hiệu chỉnh sau khi prototype API và session. Thứ tự là thứ tự ưu tiên triển khai, không phải kế hoạch thay đổi được thực thi trong khảo sát này.

| Thứ tự | Màn Shuffle hiện tại | Màn hình mới trong `ui/` | Độ khó |
|---:|---|---|---|
| 1 | Header/sidebar dùng chung, điều hướng và khung trang | App shell, navigation, route/layout dùng chung | Vừa |
| 2 | `/login`, `/login2`, `/register`, `/loginsetup`, `/login_sso`, `/login/:key/mfa-setup` | Đăng nhập, khởi tạo tài khoản, SSO và MFA | Khó |
| 3 | `/dashboard`, `/new-dashboard`, `/dashboards`, `/dashboard/:key`, `/dashboards/:key`, `/welcome` | Dashboard, dashboard chi tiết và trang chào | Vừa |
| 4 | `/workflows`, `/workflows2` | Danh sách workflow, tìm kiếm/lọc và thao tác hàng loạt | Vừa |
| 5 | `/workflows/:key`, `/workflows/:key/code`, `/workflows/debug`, `/debug` | Workflow editor, cấu hình và debugger | Khó |
| 6 | `/workflows/:key/run`, `/workflows/:key/execute`, `/forms`, `/forms/:key`, `/forms/:key/run` | Chạy workflow, form và theo dõi kết quả | Khó |
| 7 | `/apps`, `/apps2`, `/app`, `/apps/new`, `/apps/edit/:appid`, `/apps/:appid`, `/apis/:appid`, `/apps/authentication`, `/set_authentication` | Kho ứng dụng, cấu hình tích hợp, API explorer và xác thực ứng dụng | Khó |
| 8 | `/detections/sigma`, `/detectionframework` | Detection, rule và thư viện Sigma | Vừa |
| 9 | `/settings`, `/admin`, `/admin2`, `/admin/:key`, `/adminsetup`, `/health`, `/status` | Tổ chức, người dùng, quyền/cấu hình quản trị và health | Vừa |
| 10 | `/usecases`, `/usecases2`, `/usecases/:key`, `/usecases/:key/details`, `/getting-started`, `/onboarding`, `/onboarding/:key` | Use case, hướng dẫn và onboarding | Dễ |
| 11 | `/search`, `/docs`, `/docs/:key`, `/legal`, `/legal/:key`, `/support` | Tìm kiếm, tài liệu và hỗ trợ | Dễ |
| 12 | `/chat`, `/conversation`, `/agent`, `/agents` | Agent/chat và lịch sử hội thoại | Khó |

Route `/keepalive` và fallback `/*` cần được giữ hoặc thay bằng hành vi tương đương; cách dùng thực tế **chưa xác minh**. Các path nguồn lấy từ `frontend/src/App.jsx`.

## Chiến lược triển khai song song

1. Giữ nguyên image/service `frontend` và các route cũ làm phương án fallback/rollback. Không xóa hay sửa mã frontend upstream trong giai đoạn chuyển từng màn.
2. Tạo ứng dụng Next.js độc lập trong `ui/` (TypeScript), dùng ARTEX design-system làm nguồn component, token, theme và bố cục. README của gói ARTEX nói `design-system/` là bộ component/style để ghép, không phải ứng dụng độc lập; `design-system/package.json` khai báo Next.js `^16.4.6`, React `^19.2.7` và chỉ có script `typecheck`. Vì frontend Shuffle khóa React `18.3.1`, giữ UI mới trong package/build riêng, không ghép dependency trực tiếp vào frontend cũ.
3. Đưa UI mới vào service/port nội bộ riêng sau khi được duyệt. Tại reverse proxy, chuyển đúng các route đã migrate sang Next.js; các path chưa migrate tiếp tục tới SPA cũ. Không để SPA `try_files ... /index.html` nhận nhầm các route dành cho Next.js.
4. Chuyển theo bảng, từng nhóm màn hình; ban đầu có thể bật route mới theo danh sách/feature flag. Giữ nguyên endpoint nghiệp vụ và hành vi cần thiết, bổ sung trạng thái loading/error/empty cho giao diện mới.
5. Đối chiếu luồng đăng nhập, API, phân quyền và chạy workflow trên môi trường thử nghiệm. Chỉ đổi mặc định route sau khi đạt tiêu chí nghiệm thu; giữ khả năng quay về route cũ trong một chu kỳ xác nhận.

Chỉ tham khảo nội dung ở `~/ref/ARTEX-Frontend-UXUI/README.md`, `~/ref/ARTEX-Frontend-UXUI/HUONG-DAN-TICH-HOP.md` và `~/ref/ARTEX-Frontend-UXUI/design-system/`; chưa sao chép bất kỳ file ARTEX nào vào repo.

## Kết nối `ui/` với backend Shuffle

### Phương án ưu tiên: proxy cùng origin

- Browser gọi API qua path cùng origin, ví dụ `/api/v1/...`; reverse proxy (hoặc proxy phía server Next.js) chuyển tiếp tới backend trong mạng compose, cổng nội bộ `5001`. Cấu hình Nginx frontend hiện tại đã làm mẫu cho `/api/v1` và `/api/v2` bằng `BACKEND_HOSTNAME`.
- Không để trình duyệt gọi trực tiếp `http://backend:5001` hoặc một host nội bộ; địa chỉ đó không nhất thiết truy cập được từ browser và sẽ tạo khác origin.
- Proxy phải chuyển tiếp cookie yêu cầu và `Set-Cookie` phản hồi, status/header, body lớn và timeout; cần kiểm tra riêng các API chạy lâu/stream như `/api/v1/streams/results`. Nginx frontend hiện tắt buffering cho API và đặt timeout dài; cần giữ hành vi tương thích khi dựng proxy mới.
- Luồng đăng nhập hiện dùng `credentials: "include"` cho `/api/v1/login` và `/api/v1/getinfo`. UI mới cần dùng session backend hiện hữu, không tự chuyển session sang localStorage. Không dùng cookie helper ARTEX làm thay thế cho auth: `design-system/src/lib/cookie.client.ts` chỉ ghi cookie phía browser với `expires` và `path`, chưa thể hiện thuộc tính bảo mật của session.

### CORS và xác thực

- Với proxy cùng origin, browser không cần gọi cross-origin API nên giảm phụ thuộc CORS. Cần xác nhận proxy giữ nguyên host/proto theo yêu cầu backend và không làm rơi cookie.
- Nếu buộc phải tách UI sang origin khác, phải xác minh/cấu hình CORS cho origin cụ thể, request có credentials, cookie `SameSite`/`Secure`/`Domain`, CSRF và luồng đăng xuất/hết hạn. Không dùng wildcard origin với credentials. Cấu hình CORS hiện tại **chưa xác minh**.
- Trước khi triển khai, kiểm tra response thực của login/getinfo để xác định cookie nào là session, thuộc tính cookie, phạm vi domain/path và cách refresh/logout. Các thuộc tính này chưa được xác minh bằng mã nguồn đã đọc.

## Rủi ro và điểm chưa xác minh

| Rủi ro/điểm cần xác minh | Tác động và cách xử lý đề xuất |
|---|---|
| Thuộc tính cookie, CORS và CSRF của backend chưa xác minh | Có thể làm login không hoạt động khi chạy song song hoặc tạo lỗi bảo mật. Xác nhận contract ở môi trường thử nghiệm trước khi chuyển màn đăng nhập. |
| Frontend hiện lấy API base từ `window.location.origin`; Vite dev/Codespaces có ngoại lệ | Nếu đặt UI dưới subpath hoặc hostname khác, URL API/redirect có thể sai. Chuẩn hóa route/proxy và kiểm tra deep-link trước khi chuyển traffic. |
| Hai SPA/Next.js cùng phục vụ trong giai đoạn song song | Quy tắc fallback có thể bắt nhầm route, gây refresh 404 hoặc vòng chuyển hướng. Cần cấu hình rõ thứ tự route tại reverse proxy và test cả deep-link. |
| Workflow editor, execution, stream kết quả và app authentication có nhiều trạng thái nghiệp vụ | Ước lượng khó; chia thành lát nhỏ, so sánh payload/response và quyền với UI cũ trước khi chuyển mặc định. |
| ARTEX design-system dùng React 19/Next 16; UI cũ dùng React 18 | Có nguy cơ xung đột nếu chia sẻ bundle/dependency. Giữ build độc lập; tương thích phiên bản thực tế sau cài đặt **chưa xác minh**. |
| Bộ `design-system/` không phải ứng dụng hoàn chỉnh | Cần tích hợp provider, CSS presets, alias, fonts và dependency theo `HUONG-DAN-TICH-HOP.md`; chưa kiểm tra build/render trên `ui/`. |
| `docker-compose.yml` chưa khai báo service `ui/` | Cách triển khai nội bộ, port, healthcheck và định tuyến mới chưa được cấu hình hoặc xác minh. Chỉ bổ sung khi được duyệt. |
| `shuffle-security` khai báo `build: .`, nhưng lần tìm Dockerfile chỉ thấy Dockerfile dưới `backend/` và `frontend/` | Khả năng build gateway theo compose hiện tại chưa xác minh; cần làm rõ trước khi chọn điểm đặt reverse proxy. |
| Host port, `DB_LOCATION`, cấu hình từ `.env`, trạng thái container và API v2 thực tế | Chưa xác minh vì không đọc `.env`, không chạy Docker và không khảo sát dữ liệu; không đưa giá trị giả định vào cấu hình triển khai. |

## Căn cứ khảo sát

Route/API/auth: `frontend/src/App.jsx`, `frontend/src/views/LoginPage.jsx`, `frontend/src/views/Workflows.jsx`, `frontend/src/views/RunWorkflow.jsx`, `frontend/src/views/Apps2.jsx`, `frontend/src/views/DetectionDashboard.jsx`, `frontend/src/views/SettingsPage.jsx`, `frontend/src/views/Admin2.jsx`.

Compose/build/proxy/backend: `docker-compose.yml`, `frontend/Dockerfile`, `frontend/entrypoint.sh`, `frontend/confd/templates/nginx.conf`, `frontend/vite.config.js`, `frontend/package.json`, `frontend/package-lock.json`, `backend/Dockerfile`, `backend/go-app/README.md`, `backend/go-app/go.mod`, `README.md`.

ARTEX: `~/ref/ARTEX-Frontend-UXUI/README.md`, `~/ref/ARTEX-Frontend-UXUI/HUONG-DAN-TICH-HOP.md`, `~/ref/ARTEX-Frontend-UXUI/design-system/package.json`, `~/ref/ARTEX-Frontend-UXUI/design-system/src/lib/cookie.client.ts`.
