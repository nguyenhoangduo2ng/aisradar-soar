# Cột mốc 2 — danh sách workflow

## API đối chiếu từ UI cũ

Các endpoint và payload dưới đây chỉ là **dự kiến theo mã nguồn**. Backend runtime được cho biết cũ hơn mã khoảng bảy tuần; chưa xác minh tương thích với backend đang chạy.

| Thao tác | Dấu vết trong mã nguồn |
| --- | --- |
| Liệt kê | `GET /api/v1/workflows`, không thêm query nếu không yêu cầu giới hạn; credentials include ([Workflows.jsx:742](../frontend/src/views/Workflows.jsx#L742), [Workflows.jsx:748](../frontend/src/views/Workflows.jsx#L748)). UI cũ dùng phản hồi như mảng workflow. |
| Tạo workflow trống | `POST /api/v1/workflows`; body JSON được tạo trong `setNewWorkflow` ([Workflows.jsx:2103](../frontend/src/views/Workflows.jsx#L2103), [Workflows.jsx:2139](../frontend/src/views/Workflows.jsx#L2139), [Workflows.jsx:2159](../frontend/src/views/Workflows.jsx#L2159), [Workflows.jsx:2166](../frontend/src/views/Workflows.jsx#L2166)). Luồng tạo truyền `name`, `description`, `tags`, `default_return_value`, `blogpost`, `status`, `usecase_ids` ([Workflows.jsx:2929](../frontend/src/views/Workflows.jsx#L2929)); giá trị ban đầu ở [Workflows.jsx:198](../frontend/src/views/Workflows.jsx#L198)–[Workflows.jsx:205](../frontend/src/views/Workflows.jsx#L205). Dự kiến body từ UI mới: `name` do người dùng nhập, các trường còn lại theo giá trị workflow trống. |
| Xóa | `DELETE /api/v1/workflows/{id}`, không gửi body ([Workflows.jsx:1471](../frontend/src/views/Workflows.jsx#L1471), [Workflows.jsx:1473](../frontend/src/views/Workflows.jsx#L1473)). |
| Nhập JSON | UI cũ parse tệp JSON rồi POST workflow khởi tạo và PUT workflow đầy đủ qua `setNewWorkflow` ([Workflows.jsx:2219](../frontend/src/views/Workflows.jsx#L2219), [Workflows.jsx:2253](../frontend/src/views/Workflows.jsx#L2253), [Workflows.jsx:2278](../frontend/src/views/Workflows.jsx#L2278), [Workflows.jsx:2123](../frontend/src/views/Workflows.jsx#L2123)). Body PUT phụ thuộc toàn bộ cấu trúc workflow nhập và metadata gắn thêm; không có body tối thiểu độc lập được xác định. **Không triển khai nhập JSON.** |
| Xuất JSON | UI cũ tạo JSON và tải trực tiếp bằng data URI trong trình duyệt, không gọi endpoint xuất ([Workflows.jsx:1196](../frontend/src/views/Workflows.jsx#L1196), [Workflows.jsx:1236](../frontend/src/views/Workflows.jsx#L1236)–[Workflows.jsx:1241](../frontend/src/views/Workflows.jsx#L1241)). Do không xác định được endpoint, **không triển khai xuất JSON**. |

## Phạm vi đã làm

- Thêm route `/workflows`, mục sidebar và bản dịch `vi`/`en`.
- Danh sách dùng `GET /api/v1/workflows`; chỉ bắt buộc `id` và `name` dạng chuỗi. Bản ghi thiếu trường bắt buộc bị bỏ và đếm; trường tùy chọn được kiểm kiểu, trường lạ bị bỏ qua.
- Tìm theo tên; bộ lọc status/tag và sắp xếp ngày sửa chỉ xuất hiện khi có dữ liệu phù hợp. Workflow cũ dùng `updated_at` theo giây ([Workflows2.jsx:6315](../frontend/src/views/Workflows2.jsx#L6315)).
- Tạo workflow trống bằng payload dự kiến ở trên; xóa có xác nhận tên, nút hủy được focus mặc định. Sau thao tác tải lại danh sách.
- Nút mở editor chỉ hiện với ID hợp lệ và URL UI cũ hợp lệ; mở tab mới. Mặc định `NEXT_PUBLIC_LEGACY_EDITOR_URL` là `http://127.0.0.1:3001`.
- `/dev/api-shape` thêm `typeof` cho từng trường trong `workflows[0]`, không xuất giá trị.
- Không sao chép component ARTEX.

## Chưa xác minh

- Chưa xác minh endpoint, payload và phản hồi trên backend runtime hiện tại, đặc biệt do độ lệch phiên bản backend.
- Chưa kiểm thử thao tác tạo/xóa hoặc link editor trong trình duyệt/phiên đăng nhập thật.
- Chưa xác minh `NEXT_PUBLIC_LEGACY_EDITOR_URL` khi đóng gói; cần cấu hình UI cũ/proxy cùng origin theo kế hoạch.
