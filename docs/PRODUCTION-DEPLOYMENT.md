# Triển khai production và tuân thủ giấy phép

## Kiến trúc và ranh giới mạng

`deploy/production/docker-compose.yml` chạy AISRadar UI, Nginx Gateway, Shuffle backend/frontend/Orborus và OpenSearch trên một Docker bridge network riêng. Chỉ Gateway publish HTTP, mặc định `127.0.0.1:8080`; backend, frontend và OpenSearch không publish port trên host. OpenSearch, file Shuffle và app hotload dùng named volumes. Gateway từ chối mọi URI bắt đầu bằng `/dev`.

Orborus cần Docker socket để tạo worker; quyền truy cập socket tương đương quyền quản trị Docker trên host. Chỉ triển khai trên máy chủ chuyên dụng, giới hạn người có quyền truy cập Docker, cập nhật Docker và giám sát container worker. Các digest Shuffle/OpenSearch có trong gói dựa trên mốc [RUNTIME-BASELINE.md](./RUNTIME-BASELINE.md); rà soát bảo mật và phê duyệt digest mới trước mỗi đợt phát hành.

## Cài đặt trên Ubuntu

### Chuẩn bị máy chủ

1. Dùng Ubuntu Server được hỗ trợ, cập nhật bản vá, cài Docker Engine và Docker Compose plugin từ nguồn tin cậy. Không cài thêm dịch vụ quản trị Docker công khai.
2. Cấp tài nguyên cho OpenSearch: tối thiểu 4 GB RAM cho JVM heap theo cấu hình Compose; tăng theo tải thực tế. Đặt `vm.max_map_count=262144` lâu dài (`/etc/sysctl.d/`), nạp bằng `sysctl --system`, rồi kiểm tra `sysctl vm.max_map_count`.
3. Xác định địa chỉ private ổn định của node Swarm. Với node mới, chạy `docker swarm init --advertise-addr <private-ip>`; xác nhận bằng `docker info` và `docker node ls`. Không quảng bá IP public. Nếu có nhiều node, cấu hình các cổng Swarm cần thiết chỉ giữa các node qua firewall riêng.
4. Rà soát chính sách UFW và Tailscale:

   ```sh
   sudo ufw status verbose
   tailscale status
   ```

   Chỉ cho phép SSH quản trị và ingress TLS/Tailscale đã dự kiến. Giữ các cổng `5001`, `80` của frontend, `9200` và `8080` không truy cập trực tiếp từ Internet. Mặc định Gateway bind `127.0.0.1`; không đổi thành `0.0.0.0` nếu chưa thiết kế ingress, firewall và giám sát. Ưu tiên reverse proxy TLS đã được quản lý hoặc Tailscale Serve trong tailnet với ACL; không bật Tailscale Funnel cho dịch vụ nội bộ.

### Cấu hình và khởi động

1. Checkout đúng phiên bản source đã được phê duyệt. Tạo `deploy/production/.env` từ `.env.example`, đặt mật khẩu OpenSearch dài/ngẫu nhiên, chỉ cấp quyền đọc cho tài khoản vận hành (`chmod 600`). Không đưa `.env` vào Git, ticket, log hay lệnh in cấu hình.
2. Xác nhận Compose đã phân giải đúng bind address và không có port publish ngoài Gateway:

   ```sh
   docker compose --env-file deploy/production/.env -p aisradar-production -f deploy/production/docker-compose.yml config --quiet
   ```

   Tránh dùng lệnh xuất toàn bộ cấu hình đã nội suy trong terminal/log vì có thể lộ mật khẩu.
3. Build UI và khởi chạy:

   ```sh
   docker compose --env-file deploy/production/.env -p aisradar-production -f deploy/production/docker-compose.yml up -d --build
   docker compose --env-file deploy/production/.env -p aisradar-production -f deploy/production/docker-compose.yml ps
   ```

4. Xác nhận OpenSearch và UI có trạng thái `healthy`; các service còn lại `running`. Kiểm tra route `/`, `/login`, `/settings`, API qua Gateway, và bảo đảm `/dev` cùng `/dev/api-shape` trả `404`. Kiểm tra cột `PORTS`: chỉ Gateway được bind `127.0.0.1:<port>->80/tcp`. Kiểm tra đăng nhập, cookie HTTPS, thành viên tổ chức, chạy workflow và worker trong môi trường staging trước khi chuyển traffic.
5. Reverse proxy TLS phải chuyển tiếp Host, `X-Forwarded-For` và `X-Forwarded-Proto: https` tới Gateway. Nếu Tailscale Serve làm TLS ingress, chỉ phục vụ trong tailnet và áp dụng ACL. Kiểm tra certificate renewal, access logs, rate limiting và alerting ở lớp ingress.

Healthcheck Compose bao phủ UI và OpenSearch. Backend/frontend/Orborus không có healthcheck trong gói; dùng `docker compose ps`, kiểm tra readiness/API có kiểm soát và log đã được rà soát/redact. Không đăng tải log thô hoặc output có thể chứa credentials.

## Backup và khôi phục

Ưu tiên OpenSearch Snapshot API tới repository backup tách biệt; snapshot có thể giữ tính nhất quán khi cluster đang chạy. Bảo vệ repository bằng mã hóa, IAM/quyền hạn tối thiểu, retention và bản sao ngoài máy chủ.

Backup đầy đủ cả dữ liệu OpenSearch (`aisradar-production_shuffle-database`) và file Shuffle (`aisradar-production_shuffle-files`). Cách copy filesystem volume là backup offline: lên lịch gián đoạn, dừng stack (không dùng `down -v`), rồi tạo archive ra ổ backup đã mã hóa. Ví dụ sau giả định project name là `aisradar-production`, đã cài image tiện ích `alpine:3.20`, và thư mục hiện tại là đích backup:

```sh
docker compose --env-file deploy/production/.env -p aisradar-production -f deploy/production/docker-compose.yml stop
docker run --rm -v aisradar-production_shuffle-database:/source:ro -v "$PWD:/backup" alpine:3.20 tar -czf /backup/opensearch-data.tar.gz -C /source .
docker run --rm -v aisradar-production_shuffle-files:/source:ro -v "$PWD:/backup" alpine:3.20 tar -czf /backup/shuffle-files.tar.gz -C /source .
docker compose --env-file deploy/production/.env -p aisradar-production -f deploy/production/docker-compose.yml start
```

Giữ archive ngoài host production, giới hạn quyền đọc, ghi nhận thời điểm/phiên bản và kiểm thử restore định kỳ. Khôi phục OpenSearch bằng snapshot tương thích hoặc quy trình offline đã thử nghiệm; không giải nén archive lên volume đang được sử dụng.

## Cập nhật và vận hành

- Rà soát release note, dependency/image vulnerabilities, digest và license trước mỗi lần phát hành. Không cập nhật `latest` hoặc thay digest tự động mà không kiểm thử.
- Sao lưu trước cập nhật; deploy trên staging, xác minh healthcheck, login/cookie qua HTTPS, API, thành viên tổ chức, workflow/worker và backup/restore. Có phương án rollback về image/source và snapshot tương thích.
- Chỉ dùng `docker compose down` nếu cần dừng stack; không thêm `-v`. Giữ retention log phù hợp, không ghi secrets, access tokens hoặc dữ liệu alert nhạy cảm vào log hỗ trợ.
- Xem [deploy/production/README.md](../deploy/production/README.md) cho lệnh quickstart và kiến trúc gateway.

## Checklist GNU AGPLv3 khi phân phối thương mại

Thông tin này là checklist vận hành, không thay thế tư vấn pháp lý. Bán sản phẩm/dịch vụ không tự miễn nghĩa vụ của GNU AGPLv3.

- [ ] Lập inventory thành phần được phân phối hoặc cung cấp qua mạng: Shuffle backend/frontend/Orborus, AISRadar UI, worker/apps, thư viện, container images, tài liệu và tài sản. Xác minh license và quyền phân phối của từng thành phần; không coi toàn bộ repository là cùng một giấy phép. Giữ nguyên `LICENSE`, `NOTICE`, copyright và attribution hiện có.
- [ ] Khi chuyển bản thực thi/bản sửa đổi cho khách hàng, cung cấp kèm bản GNU AGPLv3 đầy đủ, thông báo bản quyền, ghi chú thay đổi/ngày sửa đổi và các điều khoản bắt buộc. Không áp đặt điều khoản bổ sung hạn chế quyền mà giấy phép cấp.
- [ ] Theo AGPLv3 §13, nếu chạy phiên bản đã sửa đổi và người dùng tương tác với nó từ xa qua mạng, cung cấp nổi bật cho các người dùng đó cơ hội nhận Corresponding Source của phiên bản đang chạy, miễn phí qua mạng và theo cách thông thường để sao chép phần mềm. Liên kết phải trỏ đúng source tương ứng, gồm các sửa đổi và scripts cần để build/install/run; giữ sẵn source cho đúng phiên bản đã triển khai.
- [ ] Phân biệt nội dung độc lập/tích hợp và đánh giá nghĩa vụ tương ứng với counsel. Không xóa thông báo license trong UI, binary, image hoặc tài liệu; rà soát việc sửa/đóng gói các thành phần AGPL, bao gồm backend/frontend, trước khi gắn nhãn thương mại.
- [ ] Lưu hồ sơ nguồn gốc, commit/digest, SBOM, notices, license texts, offer/link Corresponding Source, bản build và quy trình phát hành; thiết lập đầu mối xử lý yêu cầu source và cập nhật link theo từng release.
- [ ] Kiểm tra nội dung sản phẩm, marketing và hợp đồng không tuyên bố sở hữu độc quyền các phần chịu AGPL hoặc tạo ấn tượng rằng nghĩa vụ source không áp dụng.

Tham chiếu: `LICENSE` trong repository, văn bản GNU AGPLv3 chính thức tại <https://www.gnu.org/licenses/agpl-3.0.html>, và cố vấn pháp lý có chuyên môn open-source.
