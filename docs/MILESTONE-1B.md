# Mốc 1B — Dashboard

## Nguồn dữ liệu và đối chiếu runtime

`/dashboard` trong frontend upstream được ánh xạ sang `CombinedDashboard` từ package `@shuffleio/shuffle-core`, với `globalUrl`, `userdata`, trạng thái đăng nhập và theme truyền vào ([frontend/src/App.jsx:970](../frontend/src/App.jsx#L970), import tại [frontend/src/App.jsx:25](../frontend/src/App.jsx#L25)). Mã triển khai package `CombinedDashboard` không có trong `frontend/src`, vì vậy không thể khẳng định các endpoint nội bộ của component đã resolve được.

Các quan sát từ mã nguồn dưới đây đến từ [frontend/src/views/Dashboard.jsx](../frontend/src/views/Dashboard.jsx), không khẳng định là triển khai của `CombinedDashboard`. Kết quả runtime đã xác minh cho hai endpoint stats được ghi riêng:

| Endpoint | Mã nguồn frontend | Backend đang chạy |
| --- | --- | --- |
| `GET /api/v1/stats/{stats_id}` | [`stats_id`](../frontend/src/views/Dashboard.jsx#L1538) nằm trong danh sách 12 key (dòng 1538–1551); không gửi query parameter. Mã đọc `total`, và riêng `workflow_executions` đọc `data[].timestamp` ([dòng 1581–1626](../frontend/src/views/Dashboard.jsx#L1581)). | `workflow_executions` và `workflow_executions_success` trả object `{success, key, total, available_keys, entries}`; `entries` có 30 phần tử. Mỗi entry có `key`, `value`, `date`; kiểu cụ thể của ba trường này chưa xác minh. Không có `data[]` hoặc `timestamp`. |
| `GET /api/v1/workflows` | Không có query parameter ([dòng 1286–1294](../frontend/src/views/Dashboard.jsx#L1286)). Kết quả được dùng như danh sách; mã dùng `length`, `id`/`name` và `usecase_ids` ở các vị trí liên quan. | Chưa xác minh trong kết quả runtime này. |
| `GET /api/v1/apps` | Không có query parameter ([dòng 154–162](../frontend/src/views/Dashboard.jsx#L154)). Mã kiểm tra `success` và gán phản hồi vào `apps`; không đọc trường từng app. | Chưa xác minh trong kết quả runtime này. |

Sai khác đã xác minh: mã nguồn frontend cũ kỳ vọng `data[].timestamp`, nhưng backend đang chạy trả `entries[].{key,value,date}`. Dashboard mới dùng `entries`; `value` phải là số hữu hạn, `date` là chuỗi phân tích được thành ngày hoặc số, entry không hợp lệ bị bỏ và được đếm. Cấu trúc object stats sai định dạng sẽ hiển thị lỗi định dạng.

## Dashboard mới

- Bốn thẻ: `workflow_executions.total`, `workflow_executions_success.total`, số phần tử danh sách `/workflows`, số phần tử danh sách `/apps`. Giá trị `total` không hợp lệ sẽ báo lỗi định dạng; không có giá trị mẫu.
- Biểu đồ lượt chạy dùng `workflow_executions.entries`, sắp theo ngày và hiển thị tối đa 30 điểm; khi mọi giá trị đều bằng 0, biểu đồ vẫn phẳng và có ghi chú. Bảng thay thế hiển thị tối đa 7 entry ngày gần nhất với ngày và số lượt chạy; không còn bảng “10 lượt gần nhất”.
- Các endpoint gọi bằng path tương đối và cookie credentials qua `ui/src/lib/api.ts`; phản hồi được xác thực trước khi hiển thị. HTTP 401 chuyển hướng tới `/login`.
- Nội dung backend không được biến thành HTML hoặc URL. UI không hiển thị tên workflow/app; ngày được format thành văn bản.
- Trang `/dev/api-shape` liệt kê tên trường, kiểu và độ dài mảng; với `entries[0]`, hiển thị `typeof` của từng trường nhưng không hiển thị giá trị.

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
- Chưa xác minh giao diện/luồng dữ liệu trên trình duyệt với phiên đăng nhập thật.
- Nguồn dữ liệu cho con số “18 lượt chạy” chưa xác minh; không dùng con số này trong dashboard.
