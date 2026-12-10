# Cột mốc 4A — Triggers và hàng chờ duyệt

## Phạm vi

- Chỉ đọc dữ liệu qua `GET`; không có thao tác tạo, bật/tắt, duyệt, từ chối hoặc hủy.
- Không hiển thị giá trị webhook đầy đủ, argument của lịch hoặc kết quả execution.
- Hàng chờ duyệt chỉ đọc dữ liệu tối thiểu và liên kết tới trang chi tiết hiện có; trang ghi rõ chưa có nút duyệt.

## Cấu trúc API

`GET /api/v1/triggers` trả về object với các trường `webhooks` và `schedules`; hai trường này có thể là mảng, `null` hoặc vắng mặt. Theo quan sát runtime trên `/dev/api-shape`, `webhooks` là mảng; mỗi webhook có `id`, `environment`, `status` và `info.url`, không có `name` hay `workflow`. UI dùng `name` nếu có, nếu không dùng `id`; URL chỉ hiển thị dấu `…` kèm tối đa 4 ký tự cuối. Parser không đọc hoặc hiển thị khóa `auth`/`authorization`.

Mô hình entry dưới đây phản ánh cấu trúc webhook thật đã quan sát và các trường tùy chọn UI hiểu được:

```text
{
  webhooks?: [{
    id: string,
    name?: string,
    workflow_id?: string,
    workflow?: string,
    environment?: string,
    status?: string,
    info?: { url?: string },
    url?: string
  }],
  schedules?: [{
    id?: string,
    name?: string,
    workflow_id?: string,
    workflow?: string,
    environment?: string,
    status?: string,
    frequency?: string,
    seconds?: number
  }]
}
```

- Với `schedules`, tên hiển thị cũng có thể fallback sang `id` khi thiếu `name`.
- Route backend và danh sách hiện có: `backend/go-app/main.go:6727`, `frontend/src/views/Admin.jsx:864-886`.
- Dạng URL webhook được UI upstream tham chiếu: `frontend/src/views/Workflows2.jsx:5753`; trường hiển thị webhook: `frontend/src/views/Admin.jsx:5061-5095`.
- Schedule dùng `frequency` hoặc `seconds`, cùng workflow ID: `frontend/src/views/Admin.jsx:4918-4938`.
- Parser không suy diễn object thành danh sách; object sai hình dạng được chẩn đoán an toàn thay vì tính là phần tử bị bỏ; `null`/vắng là danh sách rỗng. Chẩn đoán chỉ ghi kiểu và tối đa 10 tên khóa, mỗi tên tối đa 30 ký tự; khóa `auth`/`authorization` được ẩn.
- Trang `/triggers` dùng các cột tên, workflow, môi trường, trạng thái, URL che hoặc tần suất: `ui/src/components/triggers-page.tsx:27-194`. URL chỉ hiện dấu `…` kèm tối đa 4 ký tự cuối (`ui/src/lib/triggers.ts:20-30`); mọi ô văn bản được cắt ngắn.

## Hàng chờ duyệt

- Đọc tối đa 20 workflow từ `GET /api/v1/workflows`, chỉ dùng `id` và `name`; sau đó đọc danh sách execution theo từng workflow từ `GET /api/v2/workflows/{id}/executions`.
- Tối đa 3 request execution chạy đồng thời. Chỉ giữ lượt chạy có `status === "WAITING"` hoặc có `results[].status === "WAITING"`.
- Dữ liệu được hiển thị giới hạn ở `id`, `name`, `execution_id`, `status` và `started_at`. Parser dùng chung của cột mốc 3; approvals không tuần tự hóa hoặc hiển thị nội dung `results`.
- Mỗi dòng liên kết tới `/workflows/[id]/executions/[executionId]` với prefetch tắt. Trang chi tiết hiện có là `ui/src/app/workflows/[id]/executions/[executionId]/page.tsx`.
- Luồng và giới hạn: `ui/src/components/approvals-page.tsx:25-78`; validator dữ liệu: `ui/src/lib/approvals.ts:20-82`; route: `ui/src/app/approvals/page.tsx`.
- Nguyên nhân lỗi `/approvals`: trước sửa, `ui/src/lib/approvals.ts:47` bắt buộc dữ liệu executions phải là mảng. Runtime trả object bọc với `executions` cũng là object, nên `parseWaitingApprovals` ném lỗi định dạng dù request thành công. Bản sửa dùng `parseExecutionList` từ cột mốc 3; object sai hình dạng có chẩn đoán an toàn, còn `null`/vắng là rỗng. Workflow sai cấu trúc hoặc request lỗi được bỏ qua và cộng vào số workflow không đọc được; lỗi 401 vẫn đưa về đăng nhập. Không đọc hoặc hiển thị trường `auth`/`authorization`.
- Nguồn khảo sát endpoint và trạng thái chờ: `docs/MILESTONE-4-SURVEY.md:38`.

## Inspector và ngôn ngữ

- `/dev/api-shape` mô tả `webhooks` và `schedules`: object có tối đa 10 tên khóa và kiểu của giá trị đầu; mảng có độ dài và kiểu phần tử đầu. Không hiển thị giá trị; tên khóa `auth`/`authorization` được ghi `đã ẩn`.
- Chuỗi chỉ dùng trên hai trang mới có bản dịch `vi` và `en`: `ui/src/lib/i18n.tsx:20-46`, `ui/src/lib/i18n.tsx:168-194`.

## Kiểm tra

- Xác nhận bằng `npm run typecheck`, `npm run lint` và `npm run build` trong `ui/`.
- Response runtime được ghi nhận theo quan sát trình duyệt nêu trong yêu cầu; chưa tự gửi request tới backend trong phiên sửa này.
