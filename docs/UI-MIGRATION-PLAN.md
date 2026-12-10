# Kế hoạch chuyển đổi UI

> Đây là đề xuất để chủ dự án quyết định, không phải phê duyệt triển khai. Trong giai đoạn chuyển tiếp giữ nguyên backend và frontend Shuffle; không sửa mã upstream. Các route được ghi nhận từ `frontend/src/App.jsx`.

## 1. CỘT MỐC

### Cột mốc 0 — spike kỹ thuật, chưa làm giao diện

Tạo một trang thử nghiệm tối thiểu trong `ui/`, không làm shell hay thiết kế giao diện. Trang gọi `GET /api/v1/getinfo` qua proxy cùng origin; kiểm tra luồng đăng nhập theo API hiện có và việc trình duyệt gửi session tới proxy/backend.

**Điều kiện tiên quyết**

- Node.js LTS phải được cài bên trong Ubuntu (WSL), không phải chỉ trên Windows. Chưa cài Node.js hoặc dependency nào trước khi chủ dự án gõ **"duyệt"**.
- Dependency tối thiểu đề xuất cho spike, lấy đúng phiên bản khai báo từ `~/ref/ARTEX-Frontend-UXUI/design-system/package.json`: `next: ^16.4.6`, `react: ^19.2.7`, `react-dom: ^19.2.7`, `typescript: ^5.9.3`. `react-dom` đi cùng React/Next để chạy ứng dụng. Các chuỗi `^...` là range được khai báo trong package.json, không phải phiên bản cài đã khóa; cần chủ dự án duyệt trước khi cài.

**Cách chạy spike**

- Chạy Next.js trên cổng riêng, ví dụ `3100`, và cấu hình Next rewrites để chuyển `/api/v1/:path*` tới backend hiện có. Browser gọi cùng origin của Next; backend đích chỉ được dùng phía proxy.
- Không sửa `docker-compose.yml` trong spike. Nếu cần thêm service để chạy hoặc proxy spike, dừng và hỏi chủ dự án trước.
- Cookie trên `localhost` không được tách biệt theo cổng. Vì vậy UI cũ ở cổng `3001` và UI mới có thể dùng chung hoặc ghi đè cookie của nhau. Dùng hồ sơ trình duyệt riêng cho spike và ghi lại các quan sát về cookie/session; không ghi giá trị cookie.

**Cách kiểm tra và dữ liệu cần ghi lại**

1. Mở trang qua origin của `ui/`, gọi `/api/v1/getinfo` khi chưa đăng nhập, sau đó đăng nhập bằng tài khoản thử nghiệm và gọi lại; tải lại trang rồi kiểm tra lại session. Thử thêm phiên hết hạn/đăng xuất nếu backend cho phép.
2. Xác nhận browser chỉ gọi origin hiện tại, proxy chuyển yêu cầu đúng backend và phản hồi có thể sử dụng được. Không giả định trước status code hay tên/thuộc tính cookie: ghi nhận kết quả quan sát được.
3. Ghi lại từng kịch bản, status, thời gian phản hồi, request/response headers liên quan (`Host`, `Origin`, `X-Forwarded-Proto`, `Cookie`, `Set-Cookie`), tên cookie và thuộc tính (không lưu giá trị cookie/token), kết quả `/getinfo` trước/sau đăng nhập, hành vi sau reload và lỗi proxy nếu có. Che dữ liệu định danh người dùng.
4. Chỉ thử với tài khoản/dữ liệu thử nghiệm; không ghi mật khẩu, token hay giá trị cookie vào log, issue hoặc tài liệu.

**Tiêu chí nghiệm thu đo được**

- 100% kịch bản trong ma trận chưa đăng nhập → đăng nhập thành công → reload → phiên hết hạn/đăng xuất được chạy và có kết quả ghi lại.
- Mọi request API từ browser dùng cùng origin; không có request trực tiếp từ browser tới hostname/cổng nội bộ backend.
- Sau đăng nhập, `/getinfo` trả về trạng thái người dùng đã xác thực qua cùng proxy; sau khi session bị hết hạn/đăng xuất, trang không còn coi người dùng là đã xác thực.
- Đã ghi status, các header cần thiết và thuộc tính cookie (không ghi giá trị bí mật); lỗi nào cũng có kết quả rõ ràng, không có lỗi bị bỏ qua.

### Cột mốc 1 — khung ứng dụng, đăng nhập cơ bản và Dashboard

- Làm lại shell gồm sidebar, header, theme sáng/tối và đa ngôn ngữ tiếng Việt/tiếng Anh (`vi`/`en`).
- Đăng nhập cơ bản; **chưa gồm** SSO, MFA, đăng ký tài khoản hoặc khởi tạo tài khoản/tổ chức.
- Làm lại Dashboard chính. Chưa chuyển các dashboard phụ/chi tiết nếu chưa được quyết định riêng.

**Tiêu chí nghiệm thu đo được**

- Các trạng thái đăng nhập thành công và thất bại đều có ít nhất một kiểm thử e2e; sau đăng nhập thành công, reload vẫn phản ánh đúng session backend.
- E2E đăng nhập mở Dashboard và xác nhận nội dung chính cùng trạng thái tải/lỗi; không có lỗi console hoặc request API cùng origin thất bại ngoài kết quả kỳ vọng.
- Theme đổi qua lại được và giữ lựa chọn sau reload; switch `vi`/`en` đổi toàn bộ chuỗi giao diện thuộc phạm vi cột mốc, không còn key dịch thiếu.
- Các liên kết sidebar trong phạm vi cột mốc mở đúng route; refresh trực tiếp trên từng route cũng trả đúng trang, không 404.

### Cột mốc 2 — danh sách workflow

- Làm lại danh sách workflow, tìm kiếm/lọc và các thao tác được chủ dự án duyệt.
- Workflow editor, editor code, debugger, chạy workflow và form vẫn dùng bản cũ qua proxy cùng origin. **Không viết lại editor.**
- Nút mở editor trỏ tới UI cũ trong tab mới; giai đoạn đóng gói cần đưa đích/proxy về cùng origin.

**Tiêu chí nghiệm thu đo được**

- E2E mở danh sách, tải dữ liệu và thực hiện ít nhất một thao tác tìm kiếm/lọc đã được duyệt; trạng thái rỗng và lỗi tải được hiển thị.
- Từ danh sách có thể mở một workflow vào editor cũ; deep-link và reload trên `/workflows/:key`, `/workflows/:key/code` và `/workflows/debug` tới đúng bản cũ, không bị Next.js bắt nhầm.
- Các request cần thiết cho editor/run/form vẫn cùng origin; không có thay đổi payload hoặc hành vi backend được chủ dự án chưa duyệt.

### Các cột mốc sau — nhóm theo ưu tiên

1. **Ưu tiên cao:** Apps/tích hợp và detection/rule; khảo sát riêng trạng thái, quyền và API trước khi chuyển.
2. **Ưu tiên tiếp theo:** settings/quản trị, form và các luồng chạy workflow cần thiết cho vận hành.
3. **Sau đó:** dashboards phụ, tìm kiếm, chat/agent.
4. **Tùy quyết định sản phẩm:** nội dung hỗ trợ/onboarding và các route dịch vụ Shuffle Cloud; không tự đưa vào UI on-prem.

Mỗi nhóm cần có danh sách route, kiểm thử chức năng/deep-link và tiêu chí nghiệm thu được chủ dự án duyệt trước khi bắt đầu.

## 2. PHÂN LOẠI TỪNG ROUTE — ĐỀ XUẤT CHỦ DỰ ÁN QUYẾT ĐỊNH

Phân loại dưới đây chỉ đề xuất cách xử lý ở UI mới, không xóa route hay sửa frontend cũ. “Ẩn” nghĩa là không quảng bá trong navigation và không bật trong UI mới; cần quyết định riêng về hành vi khi truy cập trực tiếp. “Bỏ” là đề xuất không đưa route dịch vụ đó vào sản phẩm on-prem, không phải xóa mã upstream.

| Route | Loại đề xuất | Lý do ngắn |
|---|---|---|
| `/`, `/dashboard`, `/new-dashboard` | Làm lại | Route vào Dashboard chính; `/` chuyển tới trang mặc định đã xác thực. |
| `/login`, `/login2` | Làm lại | Đăng nhập cơ bản thuộc cột mốc 1; chọn một route chuẩn sau khi xác nhận chuyển hướng. |
| `/register`, `/loginsetup` | Ẩn | Đăng ký/khởi tạo chưa thuộc cột mốc 1; quy trình tài khoản on-prem cần quyết định. |
| `/login_sso`, `/login/:key/mfa-setup` | Ẩn | SSO/MFA chưa thuộc cột mốc 1; cần xác minh cấu hình backend và yêu cầu vận hành. |
| `/workflows` | Làm lại | Danh sách workflow thuộc cột mốc 2. |
| `/workflows2` | Giữ bản cũ qua proxy | Biến thể/route tương thích; chưa có quyết định chuyển hay loại bỏ. |
| `/workflows/:key`, `/workflows/:key/code`, `/workflows/debug`, `/debug` | Giữ bản cũ qua proxy | Editor/debugger không viết lại trong cột mốc 2. |
| `/workflows/:key/run`, `/workflows/:key/execute`, `/forms`, `/forms/:key`, `/forms/:key/run` | Giữ bản cũ qua proxy | Giữ luồng chạy/form hiện hữu tới khi có nghiệm thu nghiệp vụ riêng. |
| `/dashboard/:key`, `/dashboards`, `/dashboards/:key` | Làm sau | Dashboard chi tiết/nhiều dashboard cần ưu tiên và API riêng được duyệt. |
| `/welcome` | Làm sau | Trang chào không nằm trong Dashboard tối thiểu; xác định lại mục đích sau cột mốc 1. |
| `/apps`, `/apps2`, `/app`, `/apps/new`, `/apps/edit/:appid`, `/apps/:appid`, `/apis/:appid` | Làm sau | Kho ứng dụng và API explorer là nhóm tích hợp có nhiều trạng thái nghiệp vụ; ưu tiên sau workflow list. |
| `/apps/authentication`, `/set_authentication` | Giữ bản cũ qua proxy | Cấu hình xác thực ứng dụng cần giữ tương thích cho tới khi nhóm Apps được chuyển và kiểm thử. |
| `/detections/sigma`, `/detectionframework` | Làm sau | Nhóm detection/rule ưu tiên cao sau workflow list; chưa thuộc cột mốc 1–2. |
| `/settings`, `/admin`, `/admin2`, `/admin/:key`, `/adminsetup`, `/health`, `/status` | Làm sau | Quản trị, health và cấu hình cần phân quyền/đối chiếu riêng trước khi làm lại. |
| `/search` | Làm sau | Chưa xác định phạm vi search, nguồn dữ liệu và cách tích hợp vào shell mới. |
| `/legal`, `/legal/:key` | Giữ bản cũ qua proxy | Nội dung pháp lý cần giữ khả năng truy cập tới khi chủ dự án duyệt văn bản thay thế; xác minh nội dung có phù hợp sản phẩm on-prem. |
| `/docs`, `/docs/:key` | Giữ bản cũ qua proxy | Tài liệu hiện có thể liên quan dịch vụ Shuffle; giữ tạm và quyết định nguồn tài liệu on-prem riêng. |
| `/support` | Bỏ | Có dấu hiệu là dịch vụ hỗ trợ của Shuffle Cloud; không đưa mặc định vào SOAR on-prem, thay bằng kênh hỗ trợ do chủ dự án chỉ định nếu cần. |
| `/usecases`, `/usecases2`, `/usecases/:key`, `/usecases/:key/details` | Bỏ | Trang use cases mang tính khám phá/giới thiệu dịch vụ; đề xuất không đưa vào giao diện vận hành on-prem. |
| `/getting-started`, `/onboarding`, `/onboarding/:key` | Ẩn | Onboarding có thể phụ thuộc đăng ký/tổ chức hoặc nội dung cloud; quyết định quy trình khởi tạo on-prem trước khi thay thế. |
| `/chat`, `/conversation`, `/agent`, `/agents` | Làm sau | Nhóm agent/chat chưa nằm trong ưu tiên ban đầu; cần quyết định khả năng và dữ liệu vận hành cần giữ. |
| `/keepalive` | Giữ bản cũ qua proxy | Route tiện ích; chưa xác minh bên gọi và tác động nếu bỏ. Không đưa vào navigation. |
| `/*` | Giữ bản cũ qua proxy | Fallback để route chưa chuyển tiếp tục hoạt động; quy tắc fallback phải tránh bắt nhầm route Next.js và deep-link. |

## 3. KIẾN TRÚC TRIỂN KHAI NEXT.JS

Các lựa chọn dưới đây là đề xuất kiến trúc, không phải cấu hình đã được kiểm chứng trong repo. `ui/` chưa tồn tại và chưa có dữ liệu build/runtime để so sánh hiệu năng.

### Standalone và static export

| Lựa chọn | Ưu điểm | Hạn chế / phù hợp |
|---|---|---|
| Next.js `output: "standalone"` | Đóng gói runtime Node tối thiểu cho triển khai tự host; hỗ trợ server-side routing và rewrites của Next.js. Phù hợp khi cần runtime để proxy API hoặc xử lý route động. | Cần chạy và cập nhật tiến trình Node; phải xác minh cách đóng gói image, healthcheck, tài nguyên tĩnh và vận hành trong compose. |
| Static export (`output: "export"`) | Phục vụ file tĩnh đơn giản qua Nginx; không cần tiến trình Node khi chạy. | Không có Next server runtime để áp dụng rewrites/middleware phía server; route động cần được xuất/định tuyến phù hợp. Mọi API proxy và fallback deep-link phải do Nginx hoặc gateway đảm nhiệm. |

**Đề xuất:** dùng standalone cho spike cột mốc 0 để kiểm chứng proxy cùng origin và route động. Chỉ chọn static export nếu xác nhận UI không cần runtime Next.js và Nginx/gateway có thể xử lý API, route động và fallback. Quyết định cuối cùng sau spike, khi đã biết mô hình deploy, giới hạn tài nguyên và yêu cầu SSR; các dữ kiện này hiện chưa có.

### Proxy bằng Next rewrites và bằng Nginx

- **Next rewrites:** cấu hình đường dẫn như `/api/v1/:path*` chuyển tới backend trong mạng service. Dễ gắn với ứng dụng Next độc lập; browser vẫn gọi cùng origin. Chỉ có tác dụng khi request đi qua Next server, không áp dụng cho static export.
- **Nginx:** một điểm vào có thể định tuyến `/api/` tới backend, route đã chuyển tới Next, route chưa chuyển tới SPA cũ và giữ fallback rõ ràng. Cần tránh để `try_files ... /index.html` của SPA cũ bắt route mới. Cấu hình hiện tại có proxy API và tắt buffering cho một số API; cần đối chiếu timeout/stream khi thiết kế mới.
- **Đề xuất:** dùng Nginx/gateway làm điểm vào production nếu đã xác định được service gateway và cách build/deploy; để Next rewrites làm proxy cho spike hoặc môi trường độc lập, tránh proxy hai lớp khi không cần. Cấu hình `shuffle-security` hiện khai báo `build: .`, trong khi ghi chú khảo sát chưa xác nhận Dockerfile tại build context; chưa đủ bằng chứng để chọn gateway này làm điểm vào.
- **Tiêu chí lựa chọn:** (1) cùng origin cho browser và cookie session; (2) routing chính xác giữa Next, frontend cũ và API; (3) deep-link/reload không 404; (4) hỗ trợ API chạy lâu/stream và headers cần thiết; (5) healthcheck, log không lộ bí mật, triển khai/rollback được; (6) không mở backend trực tiếp ra mạng ngoài.

## 4. BẢO MẬT

- **CSP và security headers:** thiết lập Content-Security-Policy, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`/`X-Frame-Options` phù hợp và HSTS chỉ khi HTTPS được cấu hình đúng. Bắt đầu CSP ở chế độ report-only, kiểm kê script/style/font/connect cần thiết, sau đó siết chính sách; chưa có bằng chứng về CSP/header hiện tại hoặc danh sách allowlist cần thiết.
- **CSRF với cookie session:** dù proxy cùng origin, xác minh `SameSite`, `Secure`, `HttpOnly`, `Path`, `Domain` và thời hạn cookie; kiểm tra backend có CSRF token hay kiểm tra `Origin`/`Referer` cho thao tác thay đổi dữ liệu. Không xem CORS là biện pháp CSRF. Không tự đổi chính sách cookie nếu chưa xác nhận tương thích backend.
- **Đăng xuất và hết hạn:** kiểm chứng API đăng xuất/hủy session thực tế; sau logout/expiry xóa trạng thái client, chặn trang cần xác thực, điều hướng đăng nhập và không để dữ liệu nhạy cảm còn hiển thị. Endpoint và thời hạn session hiện chưa xác minh.
- **Lưu token:** không lưu token/session trong `localStorage` hoặc `sessionStorage`; dùng cơ chế cookie/session backend đã kiểm chứng, không tự dựng auth song song.
- **Thu hẹp cổng host:** khi triển khai on-prem, đề xuất bind cổng backend `5001` và OpenSearch `9200` vào `127.0.0.1` thay vì tất cả interface, nếu không có yêu cầu truy cập từ máy khác. Đây là mô tả thay đổi cần xem xét; **không sửa `docker-compose.yml` trong nhiệm vụ này**. Kiểm tra cấu hình triển khai thực tế trước khi áp dụng.
- **Dependency và SBOM:** chạy `npm audit` trên dependency tree/lockfile của UI trước mỗi lần phát hành; không còn lỗ hổng Critical/High chưa được xử lý hoặc có ngoại lệ được chủ dự án ghi nhận. Tạo SBOM SPDX hoặc CycloneDX cho đúng artifact phát hành, lưu kèm hồ sơ release; công cụ tạo SBOM cần được chọn/duyệt trước, không tự thêm dependency.

## 5. CHẤT LƯỢNG VÀ NGHIỆM THU

Các kiểm tra chạy cho từng cột mốc sau khi có mã nguồn; hiện chưa có `ui/` nên chưa chạy typecheck/lint/build/e2e.

| Cột mốc | Kiểm tra và điều kiện đạt |
|---|---|
| 0 | Hoàn tất 100% ma trận kịch bản auth/session/proxy; request browser 100% cùng origin; kết quả status/header/cookie metadata được ghi không chứa bí mật; login, reload và hết hạn/đăng xuất có kết quả nhất quán theo contract quan sát được. |
| 1 | Typecheck, lint, build đều exit code 0; E2E đăng nhập thành công/thất bại và Dashboard đều đạt; 100% chuỗi thuộc phạm vi có bản `vi` và `en`; không có lỗi console; deep-link/reload qua mọi route được chuyển đạt. |
| 2 | Typecheck, lint, build đều exit code 0; E2E danh sách và tìm kiếm/lọc đã duyệt đạt; editor/debugger vẫn là bản cũ qua proxy; ít nhất ba deep-link editor/debug đã nêu đều tải đúng sau refresh; kiểm tra request API cùng origin đạt 100%. |
| Sau đó | Trước từng nhóm: typecheck/lint/build exit code 0; kiểm thử e2e bao phủ 100% luồng nghiệp vụ được ghi trong tiêu chí của nhóm; deep-link/reload cho 100% route chuyển; không có lỗi Critical/High còn mở nếu chưa có ngoại lệ được duyệt. |

**Deep-link:** kiểm tra mở URL trực tiếp và refresh trên route Next mới, route Next động và route proxy về SPA cũ. Kết quả phải là trang đúng, không 404, không redirect loop và không trả nhầm HTML của ứng dụng khác.

**i18n:** gói ARTEX hiện có file `~/ref/ARTEX-Frontend-UXUI/design-system/src/i18n/locales/vi.json`; phải kiểm tra cấu trúc/key thực dùng, độ phủ với locale `en` và khả năng tái sử dụng trước khi quyết định tích hợp. Có file dịch không đồng nghĩa đã xác minh bản dịch đầy đủ/chính xác cho AISRadar. Nghiệm thu yêu cầu 100% key được hiển thị trong phạm vi milestone có bản dịch `vi` và `en`, không fallback âm thầm hoặc thiếu chuỗi.

## 6. QUYẾT ĐỊNH CẦN CHỦ DỰ ÁN

Trả lời trước khi duyệt từng cột mốc:

- **Trước cột mốc 0:** môi trường thử nghiệm/tài khoản kiểm tra nào được phép dùng? Proxy nên thử qua Next rewrites trước hay gateway/Nginx? Cho phép ghi nhận những header/status nào sau khi đã loại bỏ dữ liệu nhạy cảm?
- **Trước cột mốc 1:** route chuẩn sau đăng nhập là `/dashboard` hay route khác? Cột mốc này chỉ hỗ trợ username/password? Theme mặc định là sáng hay tối; ngôn ngữ mặc định `vi` hay `en`? Nguồn nội dung Dashboard và chỉ số nào là bắt buộc?
- **Trước cột mốc 2:** `/workflows` là route danh sách chuẩn chứ? Những tìm kiếm/lọc/thao tác hàng loạt nào cần có? Có route cũ nào ngoài editor/debug cần giữ qua proxy?
- **Trước nhóm sau:** thứ tự Apps/detection/admin/forms/chat có đúng ưu tiên? Legal/docs/usecases/onboarding/support là nội dung cloud hay cần phiên bản on-prem? Với route “Ẩn/Bỏ”, truy cập URL trực tiếp cần trả 404, redirect, hay tiếp tục proxy bản cũ?
- **Trước triển khai:** chọn standalone hay static export? Điểm vào Nginx/gateway nào được hỗ trợ? Có chấp nhận bind host port `5001`/`9200` vào loopback trong cấu hình triển khai không? Công cụ SBOM nào đã được phê duyệt?

## 7. RỦI RO VÀ ĐIỀU CHƯA XÁC MINH

| Rủi ro/điểm cần xác minh | Tác động và cách xử lý đề xuất |
|---|---|
| Thuộc tính cookie, CORS và CSRF của backend chưa xác minh | Có thể làm login không hoạt động khi chạy song song hoặc tạo lỗi bảo mật. Xác nhận contract ở môi trường thử nghiệm trước khi chuyển màn đăng nhập. |
| `getinfo` và cookie session | Đã xác nhận `checkLogin` gọi `GET /api/v1/getinfo` với `credentials: "include"` (`frontend/src/App.jsx`, dòng 223-230). Việc cookie nào là session, thuộc tính cookie, CORS và CSRF vẫn chưa xác minh và thuộc phạm vi spike. |
| Frontend hiện lấy API base từ `window.location.origin`; Vite dev/Codespaces có ngoại lệ | Nếu đặt UI dưới subpath hoặc hostname khác, URL API/redirect có thể sai. Chuẩn hóa route/proxy và kiểm tra deep-link trước khi chuyển traffic. |
| Hai SPA/Next.js cùng phục vụ trong giai đoạn song song | Quy tắc fallback có thể bắt nhầm route, gây refresh 404 hoặc vòng chuyển hướng. Cần cấu hình rõ thứ tự route tại reverse proxy và test cả deep-link. |
| Workflow editor, execution, stream kết quả và app authentication có nhiều trạng thái nghiệp vụ | Ước lượng khó; chia thành lát nhỏ, so sánh payload/response và quyền với UI cũ trước khi chuyển mặc định. |
| Dải phiên bản React của frontend cũ và phiên bản đã khóa | `frontend/package.json` khai báo `react: ^18.3.1` (dòng 63) và `react-dom: ^18.2.0` (dòng 71); `frontend/package-lock.json` khóa cả hai ở `18.3.1` (mục `node_modules/react` dòng 16560-16561 và `node_modules/react-dom` dòng 16698-16699). Giữ UI mới tách biệt cho tới khi kiểm tra tương thích dependency/build. |
| Bộ `design-system/` không phải ứng dụng hoàn chỉnh | Cần tích hợp provider, CSS presets, alias, fonts và dependency theo `HUONG-DAN-TICH-HOP.md`; chưa kiểm tra build/render trên `ui/`. |
| ARTEX có bản dịch tiếng Việt nhưng độ phủ/chất lượng chưa xác minh | File `design-system/src/i18n/locales/vi.json` tồn tại; đối chiếu key, ngữ cảnh và nội dung AISRadar trước khi tái sử dụng. |
| `docker-compose.yml` chưa khai báo service `ui/` | Cách triển khai nội bộ, port, healthcheck và định tuyến mới chưa được cấu hình hoặc xác minh. Chỉ bổ sung khi được duyệt. |
| `shuffle-security` khai báo `build: .`, nhưng lần tìm Dockerfile chỉ thấy Dockerfile dưới `backend/` và `frontend/` | Khả năng build gateway theo compose hiện tại chưa xác minh; cần làm rõ trước khi chọn điểm đặt reverse proxy. |
| Host port, `DB_LOCATION`, cấu hình từ `.env`, trạng thái container và API v2 thực tế | Chưa xác minh vì không đọc `.env`, không chạy Docker và không khảo sát dữ liệu; không đưa giá trị giả định vào cấu hình triển khai. |
| Bind cổng 5001/9200 vào loopback | Compose hiện khai báo mapping backend và OpenSearch, nhưng host binding thực tế/phụ thuộc môi trường chưa xác minh; chỉ thu hẹp sau khi xác định yêu cầu truy cập và kiểm thử dịch vụ. |
| Dịch vụ Shuffle Cloud trong legal/docs/support/usecases/onboarding | Chưa xác minh route nào yêu cầu dịch vụ ngoài hoặc nội dung nào phù hợp on-prem. Phân loại tại mục 2 là đề xuất, cần quyết định trước khi ẩn/bỏ hoặc thay nguồn nội dung. |
| Next standalone/static export và proxy runtime | Repo chưa có `ui/`, cấu hình Nginx/gateway mới hoặc kết quả runtime; so sánh và đề xuất tại mục 3 chưa được benchmark hay nghiệm thu thực tế. |

### Căn cứ khảo sát

- Route và xác thực: `frontend/src/App.jsx`, `frontend/src/views/LoginPage.jsx`.
- Frontend và proxy: `frontend/package.json`, `frontend/package-lock.json`, `frontend/vite.config.js`, `frontend/confd/templates/nginx.conf`, `frontend/entrypoint.sh`.
- Compose/backend: `docker-compose.yml`, `backend/Dockerfile`, `backend/go-app/README.md`, `backend/go-app/go.mod`, `README.md`.
- ARTEX: `~/ref/ARTEX-Frontend-UXUI/README.md`, `~/ref/ARTEX-Frontend-UXUI/HUONG-DAN-TICH-HOP.md`, `~/ref/ARTEX-Frontend-UXUI/design-system/package.json`, `~/ref/ARTEX-Frontend-UXUI/design-system/src/i18n/locales/vi.json`, `~/ref/ARTEX-Frontend-UXUI/frontend/next.config.mjs`.
- Ghi chú khảo sát kiến trúc hiện tại: `docs/ARCH-NOTES.md`.
- Chưa đọc `.env` hoặc `shuffle-database/`; chưa chạy Docker, npm, build hay runtime test.
