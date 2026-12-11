# Cột mốc 8 — Đóng gói production độc lập và siết bảo mật triển khai

## Kết quả

- Xóa route phát triển `/dev/api-shape`; Nginx hybrid và production đều trả `404` cho tiền tố `/dev`.
- Mở rộng parser `getinfo` để nhận `active_org`, bổ sung fallback tên/ID tổ chức từ `org_id`, `org` hoặc phần tử đầu `orgs[]` khi tổ chức hoạt động chưa có tên đầy đủ.
- Tạo `deploy/production/` với Compose độc lập, gateway Nginx, mẫu biến môi trường và hướng dẫn cài đặt. Chỉ Gateway publish port (loopback mặc định); dữ liệu OpenSearch và file Shuffle dùng named volumes; UI/OpenSearch có healthcheck.
- Thêm hướng dẫn Ubuntu, Swarm, UFW/Tailscale, healthcheck, backup OpenSearch/files và checklist tuân thủ GNU AGPLv3 vào `docs/PRODUCTION-DEPLOYMENT.md`.

## Kiểm tra

`npm run typecheck`, `npm run lint` và `npm run build` trong `ui/` đều kết thúc với exit code 0. Bảng route của Next.js build không chứa `/dev/api-shape`. Chưa thực hiện Docker Compose validation/build hoặc chạy stack production; cần staging test với cấu hình hạ tầng thật trước khi public.

## Lưu ý phát hành

Các image Shuffle/OpenSearch được ghim theo digest trong [RUNTIME-BASELINE.md](./RUNTIME-BASELINE.md). Đánh giá cập nhật bảo mật và phê duyệt digest mới trước phát hành. Không commit `deploy/production/.env`; không mở backend, frontend hoặc OpenSearch trực tiếp trên host.
