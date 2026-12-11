# Milestone 3 — Run history

## Step 1: frontend API contract audit

The following contracts are evidenced by the current `frontend/src` code. The backend is about seven weeks older than this frontend, so these are expectations, not verified backend behavior.

| Operation | Endpoint and method | Minimum request body | Evidence |
| --- | --- | --- | --- |
| List executions for a workflow | `GET /api/v2/workflows/{workflow_id}/executions` | None | `frontend/src/views/AngularWorkflow.jsx:2515-2524`; the default `ALL` path stays GET at `:2522-2556`. `frontend/src/components/ExecutionPanel.jsx:437-442` also uses this GET endpoint. |
| Get one execution | No separate single-execution GET endpoint was found. The frontend retrieves one execution from the workflow execution list. | None for the list request | `frontend/src/views/AngularWorkflow.jsx:2515-2524,2579-2603`. The alternative `/api/v1/streams/results` is a POST requiring `execution_id` and `authorization` (`frontend/src/views/RunWorkflow.jsx:1026-1057`); this milestone does not use it. |
| Run a workflow | `POST /api/v1/workflows/{workflow_id}/run` | `{"execution_argument": ..., "execution_source": "form"}` | `frontend/src/views/RunWorkflow.jsx:402-418,444,487-488`. The adjacent GET branch is for answering a referenced execution, not a regular run (`:455-457`). |
| Cancel an execution | `GET /api/v1/workflows/{workflow_id}/executions/{execution_id}/abort` | None | `frontend/src/views/AngularWorkflow.jsx:2704-2720`; also `frontend/src/components/ExecutionPanel.jsx:181-189`. |

This UI uses the known workflow-executions GET to find the requested execution; it does not invent a single-execution endpoint and does not call streams or WebSockets. If the list response does not contain the requested execution or its optional action fields, the UI reports that state rather than attempting an undocumented request.

## Phát hiện bảo mật (bổ sung)
- Backend huỷ lượt chạy bằng `GET /api/v1/workflows/{id}/executions/{execution_id}/abort`. Một yêu cầu GET làm thay đổi trạng thái dễ bị lợi dụng qua điều hướng hoặc thẻ tải tài nguyên, nhất là khi cookie phiên không có SameSite (spike 0 ghi nhận backend không đặt SameSite). UI mới chỉ gọi từ nút có hộp xác nhận. Cần kiểm tra backend có chống CSRF cho endpoint này hay không; chưa xác minh.
- Proxy `/api/v2` đã thu hẹp về `/api/v2/workflows/:id/executions` (trước đó là toàn bộ `/api/v2/:path*`). Cần xác nhận khớp `:id` qua trình duyệt.
- Một lượt chạy có thể chứa bí mật trong kết quả action; UI chỉ hiển thị văn bản, cắt 2000 ký tự, không lưu.

## Chưa kiểm chứng
- Hủy lượt chạy: chưa thử trên backend thật vì workflow mẫu chạy quá nhanh. Cần một workflow có bước chờ để kiểm tra.
- Phản hồi danh sách lượt chạy có trường `authorization` (chuỗi), nghi là khóa truy cập kết quả. UI không được hiển thị, lưu hay log trường này; `execution_argument`, `result`, `results` cũng coi là dữ liệu nhạy cảm.
