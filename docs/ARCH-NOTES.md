# Ghi chú khảo sát kiến trúc hiện tại

> Phạm vi: chỉ khảo sát mã nguồn và cấu hình được phép đọc. Không đọc `.env` hay nội dung `shuffle-database/`; không chạy Docker. Các giá trị host port và đường dẫn phụ thuộc cấu hình môi trường vì vậy được ghi là chưa xác minh.

## 1. Các service trong `docker-compose.yml`

Port bên trái là port host được ánh xạ sang port container bên phải. Khi compose dùng biến không có giá trị mặc định, port host thực tế chưa xác minh.

| Service | Cổng | Vai trò theo cấu hình/mã nguồn | Tên biến môi trường được khai báo trong compose |
|---|---|---|---|
| `shuffle-security` | `${SHUFFLE_SECURITY_PORT:-3002}:80`, `${SHUFFLE_SECURITY_PORT_HTTPS:-3444}:443` | Gateway/Nginx; chú thích trong compose nói `BACKEND_HOSTNAME` được đưa vào cấu hình Nginx để proxy `/api/v1` và `/api/v2`. | `BACKEND_HOSTNAME`, `SHUFFLE_CORE_URL`, `SHUFFLE_SECURITY_URL`, `SHUFFLE_API_URL` |
| `frontend` | `${FRONTEND_PORT}:80`, `${FRONTEND_PORT_HTTPS}:443` | Phục vụ SPA React qua Nginx; template Nginx còn proxy API đến backend. | `BACKEND_HOSTNAME` |
| `backend` | `${BACKEND_PORT}:5001` | Backend Shuffle viết bằng Go, cung cấp API; mount thư mục app hotload và file từ host. | `SHUFFLE_APP_HOTLOAD_FOLDER`, `SHUFFLE_FILE_LOCATION` |
| `orborus` | Không khai báo cổng host | Điều phối nơi thực thi; compose mount Docker socket và khai báo worker image. README mô tả Orborus phân phối nơi thực thi workflow. | `SHUFFLE_APP_SDK_TIMEOUT`, `ENVIRONMENT_NAME`, `ORG_ID`, `BASE_URL`, `DOCKER_API_VERSION`, `HTTP_PROXY`, `HTTPS_PROXY`, `SHUFFLE_PASS_WORKER_PROXY`, `SHUFFLE_PASS_APP_PROXY`, `SHUFFLE_STATS_DISABLED`, `SHUFFLE_LOGS_DISABLED`, `SHUFFLE_SWARM_CONFIG`, `CLEANUP`, `SHUFFLE_WORKER_IMAGE` |
| `opensearch` | `9200:9200` | Kho dữ liệu OpenSearch; volume `shuffle-database` được bind tới vị trí host do `DB_LOCATION` chỉ định. | `OPENSEARCH_JAVA_OPTS`, `bootstrap.memory_lock`, `DISABLE_PERFORMANCE_ANALYZER_AGENT_CLI`, `cluster.initial_master_nodes`, `cluster.routing.allocation.disk.threshold_enabled`, `cluster.name`, `node.name`, `node.store.allow_mmap`, `discovery.seed_hosts`, `OPENSEARCH_INITIAL_ADMIN_PASSWORD` |

Các tên biến được nội suy thêm trong ports, hostname hoặc volume của compose: `SHUFFLE_SECURITY_PORT`, `SHUFFLE_SECURITY_PORT_HTTPS`, `FRONTEND_PORT`, `FRONTEND_PORT_HTTPS`, `BACKEND_PORT`, `BACKEND_HOSTNAME`, `SHUFFLE_APP_HOTLOAD_LOCATION`, `SHUFFLE_FILE_LOCATION`, `OUTER_HOSTNAME`, `SHUFFLE_OPENSEARCH_PASSWORD`, `DB_LOCATION`.

`backend` và `orborus` cũng khai báo `env_file: .env`; danh sách key trong file này **chưa xác minh** vì không đọc file. Các tên biến ở trên được trích từ `docker-compose.yml`; tài liệu này không ghi giá trị môi trường. `opensearch-dashboards` là cấu hình comment, không phải service đang bật trong compose.

**Lưu ý cần xác minh:** `shuffle-security` khai báo `build: .`. Trong lần khảo sát, tìm kiếm Dockerfile ở cấp repo chỉ thấy `backend/Dockerfile` và `frontend/Dockerfile`; khả năng build service này từ cấu hình hiện tại chưa xác minh.

## 2. Frontend hiện tại

- Framework: React SPA, dùng React Router v6. `frontend/package.json` khai báo khoảng phiên bản `react: ^18.3.1` (dòng 63) và `react-dom: ^18.2.0` (dòng 71). `frontend/package-lock.json` ghi phiên bản đã khóa/cài trong lockfile của cả `react` và `react-dom` là `18.3.1` (các mục `node_modules/react` dòng 16560-16561 và `node_modules/react-dom` dòng 16698-16699).
- UI: có Material UI (`@mui/material`, `@mui/icons-material`, `@mui/styles`), RSuite, `styled-components`; workflow editor dùng Cytoscape và các plugin liên quan. Đây là thư viện đang được khai báo, không phải kết luận rằng mọi màn đều dùng chúng.
- Build: Vite (`^5.4.2`), script `npm run build` chạy `vite build`, output vào `frontend/build` theo `frontend/vite.config.js`.
- Docker build: `frontend/Dockerfile` dùng Node 23 làm build stage, cài dependency với `npm install --legacy-peer-deps`, rồi build SPA. Stage cuối dùng Nginx `1.29.3`, copy `build` vào `/usr/share/nginx/html`; `frontend/entrypoint.sh` dùng `envsubst` với `BACKEND_HOSTNAME` để tạo cấu hình Nginx lúc khởi động.
- Trong compose, `frontend` dùng image dựng sẵn `ghcr.io/shuffle/shuffle-frontend:latest`, không khai báo `build:` từ thư mục frontend. Cổng host thực tế lấy từ `FRONTEND_PORT` và `FRONTEND_PORT_HTTPS`, chưa xác minh.

Nguồn: `frontend/package.json`, `frontend/package-lock.json`, `frontend/vite.config.js`, `frontend/Dockerfile`, `frontend/entrypoint.sh`, `frontend/confd/templates/nginx.conf`, `docker-compose.yml`.

## 3. Frontend gọi backend

- Trong `frontend/src/App.jsx`, `globalUrl` mặc định là `window.location.origin`. Khi chạy trên cổng `3000`, frontend dev chuyển sang `http://localhost:5001`; nhánh Codespaces thay cổng `3000`/`3001` bằng `5001`. Chưa thấy biến môi trường frontend dùng làm API base URL trong các cấu hình đã khảo sát.
- Khi build/chạy Docker, `frontend/confd/templates/nginx.conf` proxy `/api/v1` và `/api/v2` tới `http://${BACKEND_HOSTNAME}:5001`; `frontend/entrypoint.sh` thay hostname lúc container khởi động. Vite dev proxy `/api` tới `http://localhost:5001`.
- Các nhóm API được gọi thấy trong mã frontend (đây là nhóm đại diện, không phải kiểm kê đầy đủ):
  - Đăng nhập và phiên: `/api/v1/login`, `/api/v1/login/sso`, `/api/v1/getinfo` — `frontend/src/views/LoginPage.jsx`, `frontend/src/App.jsx`.
  - Người dùng/tổ chức/cấu hình/thông báo: `/api/v1/users/*`, `/api/v1/orgs/*`, `/api/v1/getsettings`, `/api/v1/users/notifications` — `frontend/src/views/SettingsPage.jsx`, `frontend/src/views/Admin2.jsx`, `frontend/src/App.jsx`.
  - Workflow, hook, thực thi và stream kết quả: `/api/v1/workflows/*`, `/api/v1/hooks/*`, `/api/v1/streams/results` — `frontend/src/views/Workflows.jsx`, `frontend/src/views/RunWorkflow.jsx`.
  - Ứng dụng tích hợp và xác thực ứng dụng: `/api/v1/apps/*`, `/api/v1/triggers/*` — `frontend/src/views/Apps2.jsx`, `frontend/src/views/SetAuthentication.jsx`.
  - Detection và file/rule: `/api/v1/detections/*`, `/api/v1/detection/*`, `/api/v1/files/*` — `frontend/src/views/DetectionExplorer.jsx`, `frontend/src/views/DetectionDashboard.jsx`.
- Nginx có cấu hình proxy cả `/api/v1` và `/api/v2`; mức độ frontend hiện dùng API v2 **chưa xác minh**.

## 4. Route và màn hình hiện có

Route được khai báo trong `frontend/src/App.jsx` (React Router). Danh sách dưới đây nhóm các path đang có; `:key`, `:appid` là tham số động.

| Nhóm màn hình | Route |
|---|---|
| Đăng nhập, đăng ký, thiết lập xác thực | `/login`, `/login2`, `/loginsetup`, `/register`, `/login_sso`, `/login/:key/mfa-setup`, `/set_authentication`, `/apps/authentication` |
| Dashboard, trang chào | `/new-dashboard`, `/dashboard`, `/dashboards`, `/dashboard/:key`, `/dashboards/:key`, `/welcome`, `/` |
| Workflow, chạy workflow, form và onboarding | `/workflows`, `/workflows2`, `/workflows/:key`, `/workflows/:key/code`, `/workflows/:key/run`, `/workflows/:key/execute`, `/workflows/debug`, `/debug`, `/forms`, `/forms/:key`, `/forms/:key/run`, `/onboarding`, `/onboarding/:key`, `/getting-started` |
| Apps, API explorer và use case | `/app`, `/apps`, `/apps2`, `/apps/new`, `/apps/edit/:appid`, `/apps/:appid`, `/apis/:appid`, `/usecases`, `/usecases2`, `/usecases/:key`, `/usecases/:key/details` |
| Detection | `/detectionframework`, `/detections/sigma` |
| Quản trị và cài đặt | `/admin`, `/admin2`, `/admin/:key`, `/adminsetup`, `/settings`, `/health`, `/status` |
| Tìm kiếm, tài liệu và hỗ trợ | `/search`, `/docs`, `/docs/:key`, `/legal`, `/legal/:key`, `/support` |
| Agent/chat và tiện ích | `/chat`, `/conversation`, `/agent`, `/agents`, `/keepalive` |
| Không khớp route | `/*` |

Danh sách phản ánh route được khai báo trong `App.jsx`, không xác nhận mọi route đều đang được điều hướng tới hoặc mọi màn hình đều hoạt động ở runtime.

## 5. Đăng nhập và xác thực

- `App.jsx` quản lý state `isLoggedIn` và dùng `react-cookie`. Hàm `checkLogin` gọi `GET /api/v1/getinfo` với `credentials: "include"` (`frontend/src/App.jsx`, dòng 223-230), tức fetch được cấu hình gửi credentials cùng request. Hàm `getUserNotifications` cũng dùng tùy chọn này cho request `GET /api/v1/users/notifications` (`frontend/src/App.jsx`, dòng 157-162). Nếu `/getinfo` báo thành công, frontend đặt trạng thái đăng nhập và cập nhật cookie từ danh sách cookie backend trả về.
- `LoginPage.jsx` gọi `/api/v1/login` hoặc `/api/v1/login/sso` với `credentials: "include"`; sau phản hồi thành công, frontend đặt cookie được trả về. Có route MFA `/login/:key/mfa-setup`.
- Ứng dụng có kiểm tra trạng thái đăng nhập và đưa người dùng chưa đăng nhập tới `/login` trong một số luồng ở `App.jsx`. Quy tắc bảo vệ đầy đủ cho từng route chưa xác minh.
- Thuộc tính cookie cuối cùng (`HttpOnly`, `Secure`, `SameSite`, `Domain`, thời hạn) và chính sách CSRF của backend **chưa xác minh**; không suy ra từ tên cookie hay code phía frontend.

## 6. Backend và nơi lưu dữ liệu

- Ngôn ngữ: Go; `backend/README.md` mô tả backend là Go, `backend/go-app/go.mod` khai báo module Go và `backend/Dockerfile` build bằng Go 1.25.0.
- Cổng: container backend expose `5001` trong `backend/Dockerfile`; compose map `${BACKEND_PORT}:5001`. Giá trị host port chưa xác minh.
- Database: `backend/go-app/README.md` nêu OpenSearch và biến cấu hình `SHUFFLE_OPENSEARCH_URL`. Compose chạy OpenSearch `3.2.0` ở `9200:9200`; volume `shuffle-database` bind thư mục host `DB_LOCATION` vào `/usr/share/opensearch/data`.
- File ứng dụng: compose mount `SHUFFLE_FILE_LOCATION` vào `/shuffle-files`; mount app hotload từ `SHUFFLE_APP_HOTLOAD_LOCATION` vào `/shuffle-apps`. Giá trị các đường dẫn host chưa xác minh; không khảo sát dữ liệu thực bên trong.

## 7. Nguồn và giới hạn xác minh

Nguồn repo đã đọc: `docker-compose.yml`, `README.md`, `backend/Dockerfile`, `backend/README.md`, `backend/go-app/README.md`, `backend/go-app/go.mod`, `frontend/package.json`, `frontend/package-lock.json`, `frontend/vite.config.js`, `frontend/Dockerfile`, `frontend/entrypoint.sh`, `frontend/confd/templates/nginx.conf`, `frontend/src/App.jsx` và các view được nêu phía trên.

Không đọc `.env` hoặc `shuffle-database/`; không chạy `docker compose config`, `docker compose ps`, build hay kiểm tra runtime. Vì vậy trạng thái container, port host sau nội suy, cấu hình CORS, thuộc tính cookie thực tế và các hành vi chỉ quan sát được khi đăng nhập **chưa xác minh**.
