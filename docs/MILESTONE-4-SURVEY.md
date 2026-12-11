# Khảo sát cột mốc 4: trigger và phê duyệt

> Phạm vi khảo sát: chỉ đọc `frontend/src`, `backend/`, `functions/`, `shuffle-apps/`. Đây là khảo sát mã hiện có, không phải xác nhận hành vi runtime. Những handler được gọi từ `shuffle.*` nhưng không có mã triển khai trong phạm vi đọc được đánh dấu **chưa xác minh**.

## 1. Webhook trigger

- **Tạo và bật:** Trigger được gắn với workflow; UI đang khảo sát dựng URL từ `globalUrl` và ID trigger. Nút Start gửi `POST /api/v1/hooks/new` với `name`, `type`, `id`, `workflow`, `start`, `environment`, `auth`, `custom_response`, `version`, `version_timeout`; dừng gọi `DELETE /api/v1/hooks/{id}/delete`. Đây là khởi động/ngừng hook hiện có, không chứng minh cách tạo trigger mới trong workflow editor. (`frontend/src/views/Workflows2.jsx:5750-5759`; `frontend/src/views/Admin.jsx:973-1062`)
- **URL:** Mẫu được UI ghép là `{globalUrl}/api/v1/hooks/webhook_{trigger.id}`; backend định tuyến callback ở `/api/v1/hooks/{key}` và yêu cầu phần key dài 44 ký tự rồi bỏ tiền tố `webhook_`. Việc máy chủ tạo/cấp phát `info.url` và quy tắc `globalUrl` theo môi trường: **chưa xác minh**. (`frontend/src/views/Workflows2.jsx:5750-5759`; `backend/go-app/main.go:1991-2041`; `backend/go-app/main.go:6692-6696`)
- **Xác thực người gọi:** Callback gọi `CheckHookAuth` chỉ khi `hook.Auth` không rỗng; do đó hook không cấu hình `auth` sẽ không qua kiểm tra xác thực người gọi trong handler này. Cơ chế và dạng cấu hình `auth` cụ thể do `shuffle.CheckHookAuth` xử lý: **chưa xác minh**. (`backend/go-app/main.go:2074-2086`)
- **Body và thực thi:** Handler đọc request body, nếu body rỗng thì dùng query string làm dữ liệu; chuyển thành `execution_argument`, đánh dấu `execution_source: "webhook"` rồi gọi workflow. Callback thành công có thể trả kết quả thực thi khi `version == "v2"`. (`backend/go-app/main.go:2089-2145`; `backend/go-app/main.go:2160-2182`)

### Endpoint webhook

| Endpoint | Phương thức | Thay đổi trạng thái | Dữ liệu nhạy cảm / khuyến nghị UI |
|---|---|---|---|
| `/api/v1/triggers` | `GET` | Không thấy tác động trạng thái trong UI; backend route gọi handler liệt kê. | UI đọc `webhooks`, `schedules`; `webhook.info.url` được hiện/cho copy. Có thể chứa URL mang tính capability; ẩn/mask theo mặc định, chỉ hiện sau thao tác có chủ ý. Nội dung response và việc có trả `auth`/token hay không: **chưa xác minh**. (`backend/go-app/main.go:6727`; `frontend/src/views/Admin.jsx:866-886`; `frontend/src/views/Admin.jsx:5060-5095`) |
| `/api/v1/hooks/new` | `POST` | Có: khởi tạo/bật hook theo UI. | Body gửi `auth` và thông tin hook. Response do `shuffle.HandleNewHook` xử lý nên có chứa URL/secret hay không: **chưa xác minh**. Không hiển thị `auth`; URL chỉ hiện có kiểm soát. (`backend/go-app/main.go:6692-6694`; `frontend/src/views/Admin.jsx:1022-1055`) |
| `/api/v1/hooks/{id}/delete` | `DELETE` | Có: UI dùng để dừng hook; handler tên `HandleDeleteHook`, việc chỉ dừng hay xóa hẳn record: **chưa xác minh**. | UI chỉ cần trạng thái thành công/lỗi; không cần trả lại URL hay `auth`. (`backend/go-app/main.go:6695`; `frontend/src/views/Admin.jsx:973-1008`) |
| `/api/v1/hooks/webhook_{id}` | `POST`, `GET`, `PATCH`, `PUT`, `DELETE` (cùng `OPTIONS`) | Có: callback hợp lệ chạy workflow. Đặc biệt `GET` cũng vào callback; handler đổi method khác `POST` thành `POST`. | Request có thể mang dữ liệu sự kiện; khi body rỗng query được dùng làm input. URL là bí mật dạng bearer nếu hook không có auth; không ghi URL/token vào log, analytics, thông báo hoặc lịch sử duyệt. Response có thể chứa kết quả workflow. (`backend/go-app/main.go:1969-1985`; `backend/go-app/main.go:2089-2145`; `backend/go-app/main.go:6694`) |

## 2. Trigger theo lịch (schedule/cron)

- Bắt đầu lịch qua `POST /api/v1/workflows/{workflowId}/schedule`; UI gửi JSON gồm `name`, `frequency`, `execution_argument`, `environment`, `id`, `start`. Backend kiểm tra đăng nhập, từ chối `org-reader`, và kiểm tra quyền theo chủ workflow hoặc cùng organization. (`backend/go-app/main.go:6652`; `backend/go-app/walkoff.go:1729-1788`; `frontend/src/views/Admin.jsx:927-967`)
- `frequency` chấp nhận cron có 5 hoặc 6 trường; nếu không khớp cron, được parse thành số giây nguyên dương (interval). Ví dụ `*/5 * * * *` hoặc `"60"`; ngữ nghĩa cron cuối cùng phụ thuộc scheduler. (`backend/go-app/walkoff.go:61-83`; `backend/go-app/walkoff.go:95-123`)
- Dừng lịch qua `DELETE /api/v1/workflows/{workflowId}/schedule/{scheduleId}`; backend kiểm tra quyền, lịch thuộc workflow, rồi dừng/xóa lịch. (`backend/go-app/main.go:6658`; `backend/go-app/walkoff.go:1459-1544`)

### Endpoint schedule

| Endpoint | Phương thức | Thay đổi trạng thái | Dữ liệu nhạy cảm / khuyến nghị UI |
|---|---|---|---|
| `/api/v1/workflows/schedules` | `GET` | Theo route là liệt kê; handler chi tiết: **chưa xác minh**. | UI khác cũng nhận `schedules` qua `/api/v1/triggers`; schedule hiển thị `wrapped_argument`, có thể chứa dữ liệu nhạy cảm. Che argument theo mặc định, chỉ mở khi cần. (`backend/go-app/main.go:6646`; `frontend/src/views/Admin.jsx:4900-4950`) |
| `/api/v1/workflows/{workflowId}/schedule` | `POST` | Có: tạo/khởi chạy lịch. | Body có `execution_argument`; response nhánh on-prem/cloud thường chỉ trả `success`/`reason`, nhưng mọi nhánh và handler runtime chưa được xác minh. Không đưa argument đầy đủ vào danh sách mặc định. (`backend/go-app/walkoff.go:1729-1788`; `backend/go-app/walkoff.go:1820-1900`) |
| `/api/v1/workflows/{workflowId}/schedule/{scheduleId}` | `DELETE` | Có: dừng lịch và xóa record lịch. | UI chỉ cần trạng thái kết quả; không cần trả argument hoặc credential. (`backend/go-app/walkoff.go:1459-1544`; `frontend/src/views/Admin.jsx:890-923`) |

## 3. Chờ phê duyệt / nhập liệu người dùng

- Khi workflow tới trigger `user_input`, backend có thể gửi yêu cầu qua email/SMS; kết quả/node có trạng thái `WAITING`. UI nhận biết `WAITING` trong kết quả thực thi và lấy thông tin câu hỏi. (`backend/go-app/walkoff.go:2650-2735`; `frontend/src/views/RunWorkflow.jsx:927-964`)
- Không thấy endpoint chuyên biệt liệt kê mọi yêu cầu phê duyệt đang chờ. Có thể lấy danh sách execution theo workflow bằng `GET /api/v1/workflows/{workflowId}/executions` rồi lọc execution/result `WAITING`; API chỉ theo từng workflow. Cấu trúc đầy đủ, paging và quyền lọc phía backend: **chưa xác minh** vì handler thuộc `shuffle.GetWorkflowExecutions`. (`backend/go-app/main.go:6647`; `frontend/src/views/RunWorkflow.jsx:911-964`)
- UI tiếp tục hoặc từ chối qua cùng endpoint `GET /api/v1/workflows/{workflowId}/run` với query `reference_execution`, `authorization`, `answer=true|false`; dữ liệu nhập đặt trong `note`. Nhánh agentic thêm `agentic=true`, `decision_id`. Form gửi GET và query; `answer=false` hiển thị form từ chối thay vì tự tiếp tục. (`backend/go-app/main.go:6656`; `frontend/src/views/RunWorkflow.jsx:402-490`; `frontend/src/views/RunWorkflow.jsx:1279-1285`; `frontend/src/components/AgentChatWidget.jsx:229-244`)
- **Ai được phép:** Backend từ chối `org-reader`; với người dùng đăng nhập kiểm tra owner/cùng organization, còn đường tiếp diễn không có session dựa vào xác thực execution/subflow. Nhánh agentic đối chiếu `authorization` với execution. Không thấy ACL riêng theo danh sách “approver”; việc phân quyền chi tiết trong `RunExecuteAccessValidation` và các handler dùng chung: **chưa xác minh**. (`backend/go-app/walkoff.go:1313-1404`)

### Endpoint phê duyệt / execution

| Endpoint | Phương thức | Thay đổi trạng thái | Dữ liệu nhạy cảm / khuyến nghị UI |
|---|---|---|---|
| `/api/v1/workflows/{workflowId}/executions` | `GET` | Liệt kê; tác động phụ của handler: **chưa xác minh**. | Có thể trả execution và authorization; UI hiện dùng authorization để theo dõi/tiếp diễn. Không hiển thị token; không lưu vào URL điều hướng, analytics hoặc log. (`backend/go-app/main.go:6647`; `frontend/src/views/RunWorkflow.jsx:911-927`) |
| `/api/v1/workflows/{workflowId}/run` | `GET` để tiếp diễn/trả lời; `POST` cũng được route và dùng để chạy workflow mới | Có: `GET` thay đổi execution dù là phương thức đọc; không dùng link/prefetch/tự retry. | `authorization` là token nhạy cảm trong query; `note` chứa dữ liệu nhập cũng nằm query. Kết quả thành công có thể trả `execution_id` và `authorization`. Không log/query-track; làm sạch URL sau khi lấy tham số; chỉ gửi khi người dùng xác nhận. (`backend/go-app/main.go:6656`; `backend/go-app/walkoff.go:1313-1454`; `frontend/src/views/RunWorkflow.jsx:402-490`) |
| `/api/v1/workflows/{workflowId}/executions/{executionId}/abort` | `POST` và alias `{key}/abort` cho `GET` | Có: abort execution. GET alias là thao tác thay đổi trạng thái qua phương thức an toàn tưởng như chỉ đọc. | Không cần token hoặc nội dung execution trong URL UI; ưu tiên POST được route rõ ràng. (`backend/go-app/main.go:6650-6651`) |

## 4. Rủi ro và mức độ bằng chứng

- **Webhook không xác thực:** Có thể xảy ra khi `hook.Auth` rỗng; endpoint callback không gọi xác thực API người dùng trước khi chạy workflow. ID trong URL không nên coi là đủ bảo vệ. (`backend/go-app/main.go:1969-1977`; `backend/go-app/main.go:2074-2086`)
- **Replay / chạy lặp:** Không thấy nonce, timestamp hoặc khóa idempotency trong callback; mỗi request hợp lệ tạo execution. Chống trùng ở workflow đích: **chưa xác minh**. (`backend/go-app/main.go:2089-2145`)
- **SSRF:** Không thấy handler callback lấy URL do caller cung cấp rồi fetch tới URL đó; đây là endpoint nhận webhook, không phải bằng chứng SSRF. SSRF qua app/action chạy bởi workflow hoặc luồng khác: **chưa xác minh**, không kết luận có lỗ hổng từ khảo sát này.
- **Phê duyệt không kiểm quyền:** Không đủ bằng chứng để kết luận “không kiểm quyền”: handler có kiểm tra user/role/owner/organization hoặc execution authorization như trên. Tuy nhiên chưa xác minh chính sách approver riêng; token trong query và GET side-effect làm tăng nguy cơ rò rỉ/replay.
- **GET làm thay đổi trạng thái:** Đã xác nhận ở webhook callback (`GET` chạy workflow), workflow `/run` (tiếp diễn execution), và alias abort (`GET`). UI mới phải gọi các API này chỉ từ hành động rõ ràng của người dùng, không dùng link, prefetch hoặc retry tự động. (`backend/go-app/main.go:1969-1985`; `backend/go-app/main.go:6650-6656`)

## 5. Phạm vi tối thiểu đề xuất cho UI mới

- Liệt kê webhook và schedule theo workflow/organization; hiển thị tên, workflow, môi trường, trạng thái và cron/interval. Mặc định che URL webhook, `auth`, token, execution authorization và schedule argument; cho phép copy URL chỉ qua hành động có xác nhận/quyền phù hợp.
- Cho phép bật/tắt webhook và schedule bằng các API hiện hữu, có xác nhận trước thao tác; phản ánh lỗi/quyền bị từ chối thay vì hiển thị thành công giả.
- Liệt kê execution `WAITING` trong phạm vi workflow mà người dùng được phép xem; hiển thị đủ thông tin câu hỏi tối thiểu, cung cấp duyệt/từ chối có nhập liệu/xác nhận, ghi nhận người thao tác ở UI nếu dữ liệu hiện có cho phép.
- **Chưa làm ở giai đoạn này:** không thiết kế endpoint/backend mới hoặc thay đổi semantics API; không tự phát lại webhook/approval; không đưa secret vào URL trình duyệt/log/telemetry; không hỗ trợ chỉnh cấu hình `auth`, tạo webhook tùy ý hay cấu hình cron nâng cao trước khi xác minh schema/quyền; không khẳng định SSRF hoặc quyền approver chi tiết khi chưa có bằng chứng.

## 6. Giới hạn khảo sát

- Chưa chạy hệ thống, chưa thử nghiệm request thực tế, chưa xác minh schema runtime hoặc cấu hình deploy.
- Các handler được gọi qua `shuffle.*` (đặc biệt `HandleNewHook`, `HandleDeleteHook`, `HandleGetTriggers`, `HandleGetSchedules`, `GetWorkflowExecutions`) không có triển khai trực tiếp trong các dòng đã đối chiếu; chi tiết response/authorization của chúng được đánh dấu **chưa xác minh**.
