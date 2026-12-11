# Mốc đóng gói hybrid v0.1

## Kiến trúc

`aisradar-gateway` là Nginx Gateway tại `127.0.0.1:8080`. Gateway chuyển API `/api/v1/` và `/api/v2/` tới `shuffle-backend:5001`, các route UI mới tới `aisradar-ui:3000`, và các route còn lại tới `shuffle-frontend:80`. UI mới và Gateway dùng chung network Docker ngoài `aisradar-soar_shuffle`; Compose này không sửa stack gốc.

URL backend mặc định trong dev là `http://127.0.0.1:5001`. Bản đóng gói đặt `BACKEND_URL=http://shuffle-backend:5001` ở cả build và runtime. Khi build riêng, truyền cùng giá trị qua build arg `BACKEND_URL`.

## Chạy khi triển khai

Chỉ thực hiện sau khi stack gốc đã tạo network `aisradar-soar_shuffle`. Dùng project name `aisradar-soar` cho stack gốc để network có đúng tên. Sau khi xác nhận network và cấu hình, build/khởi chạy riêng Compose này bằng:

```sh
docker compose -p aisradar-soar -f deploy/hybrid/docker-compose.yml up -d --build
```

Port Gateway chỉ bind vào loopback máy chủ (`127.0.0.1:8080:80`); đặt TLS/reverse proxy công khai phía trước nếu cần truy cập từ xa. Không dùng Node image tag nổi `node:24-alpine` trực tiếp cho production: xác minh image và ghim digest SHA256 cho từng stage trước khi phát hành.

## Thu hẹp các port của stack gốc trên Linux

Compose gốc đang publish một số cổng mà không giới hạn địa chỉ bind. Trên máy chủ Linux, tạo file override cục bộ (không đưa secrets vào file) và áp dụng `!override` để chỉ mở các cổng đó trên loopback. `!override` yêu cầu Docker Compose v2.24.4 trở lên:

```yaml
services:
  backend:
    ports: !override
      - "127.0.0.1:5001:5001"
  frontend:
    ports: !override
      - "127.0.0.1:3001:80"
  shuffle-security:
    ports: !override
      - "127.0.0.1:3002:80"
      - "127.0.0.1:3444:443"
  opensearch:
    ports: !override
      - "127.0.0.1:9200:9200"
```

Khi dùng override, truyền cả file Compose gốc, file override và `deploy/hybrid/docker-compose.yml` vào cùng lệnh Compose, giữ project name `aisradar-soar`; kiểm tra kết quả bằng `docker compose ... config` trước khi triển khai. Không thay đổi `.env` để cấu hình bind này.

## Giới hạn kiểm thử

Đã kiểm tra UI bằng `npm run typecheck`, `npm run lint`, `npm run build`. Chưa chạy `docker compose config`, Docker build, hoặc khởi chạy stack trong mốc này. Trước khi triển khai cần xác nhận network ngoài, DNS các container upstream, phiên bản Docker Compose, TLS và luồng đăng nhập/cookie qua Gateway.
