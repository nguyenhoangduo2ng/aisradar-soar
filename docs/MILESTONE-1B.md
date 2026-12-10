# Mốc 1B — Dashboard

## Nguồn dữ liệu đã đọc

`/dashboard` trong frontend upstream được ánh xạ sang `CombinedDashboard` từ package `@shuffleio/shuffle-core`, với `globalUrl`, `userdata`, trạng thái đăng nhập và theme truyền vào ([frontend/src/App.jsx:970](../frontend/src/App.jsx#L970), import tại [frontend/src/App.jsx:25](../frontend/src/App.jsx#L25)). Mã triển khai package `CombinedDashboard` không có trong `frontend/src`, vì vậy không thể khẳng định các endpoint nội bộ của component đã resolve được.

Các quan sát dưới đây đến từ [frontend/src/views/Dashboard.jsx](../frontend/src/views/Dashboard.jsx), không khẳng định là triển khai của `CombinedDashboard`:

| Endpoint | Tham số | Trường được mã đọc |
| --- | --- | --- |
| `GET /api/v1/stats/{stats_id}` | [`stats_id`](../frontend/src/views/Dashboard.jsx#L1538) nằm trong danh sách 12 key (dòng 1538–1551); không gửi query parameter. | `total` được kiểm tra/hiển thị tại dòng 1653–1664. Với `workflow_executions`, mã đọc `data` ở dòng 1581–1617 và `timestamp` ở dòng 1617–1626. Endpoint ở dòng 1424. |
| `GET /api/v1/workflows` | Không có query parameter ([dòng 1286–1294](../frontend/src/views/Dashboard.jsx#L1286)). | Kết quả được gán như danh sách tại dòng 1302–1309; dùng `length` tại dòng 1357, `id`/`name` tại dòng 780–794 và `usecase_ids` tại dòng 816–834. |
| `GET /api/v1/apps` | Không có query parameter ([dòng 154–162](../frontend/src/views/Dashboard.jsx#L154)). | Phản hồi được kiểm tra `success` khi bằng `false` tại dòng 182–185, sau đó gán trực tiếp vào `apps` tại dòng 187. Mã này không đọc trường nào của từng app. |

Đây là cấu trúc DỰ KIẾN từ mã nguồn. Backend đang chạy cũ hơn mã nguồn khoảng bảy tuần; schema thực tế chưa được xác minh. Dashboard mới chỉ dùng các trường/list được nêu ở trên, kiểm tra runtime và hiển thị lỗi định dạng nếu cấu trúc dùng bị sai.

## Dashboard mới

- Bốn thẻ: `workflow_executions.total`, `workflow_executions_success.total`, số phần tử danh sách `/workflows`, số phần tử danh sách `/apps`. `total` vắng mặt sẽ hiển thị “không có dữ liệu”; không có giá trị mẫu.
- Biểu đồ 7 ngày và bảng tối đa 10 lượt gần nhất chỉ dùng `workflow_executions.data[].timestamp`.
- Các endpoint gọi bằng path tương đối và cookie credentials qua `ui/src/lib/api.ts`; phản hồi được xác thực trước khi hiển thị. HTTP 401 chuyển hướng tới `/login`.
- Nội dung backend không được biến thành HTML hoặc URL. UI không hiển thị tên workflow/app; các timestamp được format thành văn bản.
- Trang `/dev/api-shape` liệt kê tên trường, kiểu và độ dài mảng mà không hiển thị giá trị phản hồi.

**Phải xóa `ui/src/app/dev/api-shape/page.tsx` và component kiểm tra cấu trúc liên quan trước khi phát hành.** Trang gọi `notFound()` trong production, nhưng vẫn là công cụ phát triển có chủ đích.

## Thành phần giao diện tham khảo

| ARTEX design-system | Đã dùng tại |
| --- | --- |
| `design-system/src/components/ui/card.tsx` | `ui/src/components/ui/card.tsx` |
| `design-system/src/components/ui/table.tsx` | `ui/src/components/ui/table.tsx` |
| `design-system/src/components/ui/skeleton.tsx` | `ui/src/components/ui/skeleton.tsx` |

Biểu đồ dùng Recharts trực tiếp; không sao chép `chart.tsx`.

## Chưa xác minh

- Không có mã nguồn `CombinedDashboard` đã cài trong `frontend/src`; endpoint thực tế của package đó chưa xác minh.
- Chưa xác minh schema bằng backend đang chạy; bản backend cũ có thể khác mã nguồn.
- Chưa xác minh giao diện/luồng dữ liệu trên trình duyệt với phiên đăng nhập thật.
