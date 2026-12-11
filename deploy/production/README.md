# Gói triển khai production AISRadar SOAR

Gói này chạy UI AISRadar, gateway Nginx và các service Shuffle/OpenSearch trên một Docker network riêng. Chỉ `aisradar-gateway` publish cổng host; mặc định là `127.0.0.1:8080`. Dữ liệu OpenSearch, file Shuffle và app hotload được lưu trong named volumes.

## Cài đặt nhanh

1. Cài Docker Engine và Docker Compose plugin trên Ubuntu; bảo đảm host có ít nhất 4 GB RAM dành cho OpenSearch và đã đặt `vm.max_map_count=262144`.
2. Tạo file cấu hình cục bộ từ mẫu, đặt mật khẩu OpenSearch mạnh và duy nhất. Không commit file `.env` này:

   ```sh
   cp deploy/production/.env.example deploy/production/.env
   chmod 600 deploy/production/.env
   $EDITOR deploy/production/.env
   ```

3. Với workflow execution qua Orborus, khởi tạo Docker Swarm chỉ định địa chỉ IP private có thể truy cập từ các worker:

   ```sh
   docker swarm init --advertise-addr <private-ip>
   ```

   Không khởi tạo Swarm với địa chỉ giao diện public. Nếu Swarm đã khởi tạo, kiểm tra `docker info` thay vì khởi tạo lại.
4. Kiểm tra chính sách firewall trước khi chạy:

   ```sh
   sudo ufw status verbose
   tailscale status
   ```

   Chỉ cho phép truy cập dịch vụ qua reverse proxy TLS riêng hoặc Tailscale Serve trong tailnet; không đặt `AISRADAR_BIND_IP=0.0.0.0` trừ khi đã thiết kế firewall/inbound access rõ ràng. Không chuyển tiếp trực tiếp các cổng backend, frontend hay OpenSearch.
5. Kiểm tra cấu hình, build UI và khởi động:

   ```sh
   docker compose --env-file deploy/production/.env -p aisradar-production -f deploy/production/docker-compose.yml config --quiet
   docker compose --env-file deploy/production/.env -p aisradar-production -f deploy/production/docker-compose.yml up -d --build
   docker compose --env-file deploy/production/.env -p aisradar-production -f deploy/production/docker-compose.yml ps
   ```

6. Xác nhận `shuffle-opensearch` và `aisradar-ui` báo `healthy`; xác nhận gateway, backend và frontend ở trạng thái `running`. Mở `http://127.0.0.1:8080` trên host hoặc reverse proxy TLS. Kiểm tra `/dev` và `/dev/api-shape` đều trả `404`. Backend, frontend và OpenSearch không được có cột `PORTS` publish ra host trong `docker compose ps`.

## TLS / Tailscale

Khuyến nghị để gateway chỉ bind loopback và đặt trước nó reverse proxy TLS đã được vận hành/giám sát, chuyển tiếp tới `http://127.0.0.1:8080`. Mẫu cấu hình TLS termination nằm trong comment cuối `nginx.conf`; nếu bật TLS tại đây, phải mount chứng thư, bổ sung port bind loopback `443` vào service gateway và chuyển tiếp `X-Forwarded-Proto: https`. Không expose cổng origin ra Internet.

Với truy cập nội bộ, cấu hình Tailscale Serve làm HTTPS ingress riêng trỏ về `http://127.0.0.1:8080`; chỉ dùng trong tailnet, không bật Funnel. Giới hạn truy cập bằng ACL của tailnet.

## Backup, cập nhật và khôi phục

- Dùng OpenSearch snapshot API tới repository backup đã cấu hình để tạo snapshot nhất quán. Với backup offline của volume, lên lịch bảo trì, dừng stack không xóa volume, rồi sao lưu named volume `aisradar-production_shuffle-database`; sao lưu riêng `aisradar-production_shuffle-files`. Không xóa volumes khi cập nhật hoặc dừng dịch vụ.
- Mã triển khai tham chiếu digest Shuffle/OpenSearch đã ghi trong `docs/RUNTIME-BASELINE.md`; xác minh và phê duyệt digest/image mới trước khi cập nhật. UI được build từ source checkout. Thực hiện `docker compose ... up -d --build`, kiểm tra health và luồng đăng nhập/API trước khi đưa traffic qua reverse proxy.
- Giữ bản backup mã hóa, hạn chế quyền đọc và kiểm tra quy trình restore định kỳ. Không lưu mật khẩu OpenSearch trong cùng nơi truy cập công khai với backup.

Xem [hướng dẫn triển khai và tuân thủ](../../docs/PRODUCTION-DEPLOYMENT.md) cho checklist vận hành máy chủ, backup, kiểm tra sức khỏe và GNU AGPLv3.
