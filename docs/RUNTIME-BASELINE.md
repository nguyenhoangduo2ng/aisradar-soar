# Mốc môi trường chạy thử (runtime baseline)

Ngày ghi: 2026-12-10T03:32Z
Commit mã nguồn gốc (upstream): 9d11d694, Wed Nov 18 12:31:49 2026 +0530

Thẻ latest thay đổi theo thời gian. Digest dưới đây là mốc để tái lập.

| Image | Tag | Digest | Tạo lúc |
|---|---|---|---|
| ghcr.io/shuffle/shuffle-frontend | latest | sha256:18c504a45ce853387275f63170e7df662ec9a2b3dd0f56da7458fda22b7379e0 | 2026-09-28 14:44:23 +0000 UTC |
| ghcr.io/shuffle/shuffle-backend | latest | sha256:6342d3996eb4cad2e927f9af756ba68ff00b9ca8fad26b9642c8bcb0acb21f69 | 2026-09-28 14:45:22 +0000 UTC |
| ghcr.io/shuffle/shuffle-orborus | latest | sha256:5fed3672b8be2c9b6042eaa4da0d1fe321ab93ec9d0264b10e46560242ef2183 | 2026-09-16 13:06:58 +0000 UTC |
| ghcr.io/shuffle/shuffle-worker | latest | sha256:784f80e55e8ede3191fcde48626d6186303f32cade73ce5c0ebe55cff0ae6be7 | 2026-09-28 14:45:15 +0000 UTC |
| ghcr.io/shuffle/shuffle-security | latest | sha256:5b1b2cd462f736c1ad71accb1842bfbf21493dee6e301e0d2e3f79790b674588 | 2026-12-07 03:31:34 +0000 UTC |
| opensearchproject/opensearch | 3.2.0 | sha256:23297b8d8545e129dd58c254ed08d786dc552410ba772983ad2af31048d2f04b | 2025-08-14 03:52:52 +0000 UTC |

## Ghi chú
- Image giao diện được build 2026-09-28, mã nguồn upstream đang clone có commit 2026-11-18: hai bên có thể khác nhau.
- Backend, orborus, worker cũng là bản latest cũ khoảng 2 tháng; OpenSearch 3.2.0 cần rà soát cảnh báo bảo mật trước khi dùng cho khách.
- Khi chạy, Shuffle còn tải các image ứng dụng frikky/shuffle:<tên>_<phiên bản>; cần ghim ở giai đoạn đóng gói.
