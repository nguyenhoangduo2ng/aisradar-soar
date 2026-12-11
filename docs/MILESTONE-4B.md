# Cột mốc 4B — Hành động ghi an toàn cho Triggers và Approvals

## Phạm vi

- Chỉ thêm thao tác dừng webhook/schedule và duyệt/từ chối execution đang chờ.
- Không tạo trigger mới, không chỉnh sửa workflow và không thay đổi backend.
- Mọi thao tác ghi đều yêu cầu người dùng xác nhận trong hộp thoại trước khi gửi request.

## Triggers

- Webhook có `id` hợp lệ có thể dừng bằng `DELETE /api/v1/hooks/{id}/delete`.
- Schedule có `workflow_id` (hoặc `workflow`) và `id` hợp lệ có thể dừng bằng `DELETE /api/v1/workflows/{workflowId}/schedule/{id}`.
- Phản hồi thành công/lỗi hiển thị `reason` khi là chuỗi an toàn, tối đa 300 ký tự; danh sách triggers được tải lại sau request.
- Webhook URL tiếp tục chỉ hiện dấu `…` và tối đa 4 ký tự cuối. Parser không đọc hoặc hiển thị `auth`.
- Trigger đang tắt có liên kết tới giao diện cũ (`/admin`). UI mới không tạo webhook hoặc schedule vì thiếu cấu hình `auth`/`argument` cần thiết.

## Approvals

- Parser chỉ lấy `authorization` cho trang Approvals; giá trị chỉ được giữ trong state React tạm thời. Không đưa token vào liên kết, storage, log hoặc giao diện.
- Câu hỏi chỉ lấy từ action có `status === "WAITING"`; trường `information` được đọc sau khi parse JSON an toàn của `result` và giới hạn 500 ký tự.
- Hộp thoại xác nhận hiển thị workflow, execution ID và câu hỏi; ghi chú tùy chọn bị giới hạn 300 ký tự.
- Sau xác nhận, gửi đúng một request `GET /api/v1/workflows/{workflowId}/run` với query `reference_execution`, `answer`, `authorization` nếu có và `note` nếu có. Không retry hoặc prefetch.
- Nếu thiếu `authorization` và backend trả 401/403, hiển thị thông tin phản hồi cùng liên kết mở execution trên giao diện cũ. Sau thành công, xóa token khỏi state và tải lại hàng chờ.

## Kiểm tra

- `npm run typecheck`, `npm run lint` và `npm run build` trong `ui/` đều hoàn tất với exit code 0.
