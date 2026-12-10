# Cột mốc 4A — Triggers và hàng chờ duyệt

## Phạm vi

- Chỉ đọc dữ liệu qua `GET`; không có thao tác tạo, bật/tắt, duyệt, từ chối hoặc hủy.
- Không hiển thị giá trị webhook đầy đủ, argument của lịch hoặc kết quả execution.
- Hàng chờ duyệt chỉ đọc dữ liệu tối thiểu và liên kết tới trang chi tiết hiện có; trang ghi rõ chưa có nút duyệt.

## Cấu trúc API dự kiến

`GET /api/v1/triggers` được dự kiến trả về object với hai mảng tùy chọn. Cấu trúc dưới đây suy ra từ route và cách frontend hiện tại dùng dữ liệu; chưa xác nhận bằng response runtime.

```text
{
  webhooks?: [{
    name: string,
    workflow_id?: string,
    workflow?: string,
    environment?: string,
    status?: string,
    info?: { url?: string },
    url?: string
  }],
  schedules?: [{
    name: string,
    workflow_id?: string,
    workflow?: string,
    environment?: string,
    status?: string,
    frequency?: string,
    seconds?: number
  }]
}
```

- Route backend và danh sách hiện có: `backend/go-app/main.go:6727`, `frontend/src/views/Admin.jsx:864-886`.
- Dạng URL webhook được UI upstream tham chiếu: `frontend/src/views/Workflows2.jsx:5753`; trường hiển thị webhook: `frontend/src/views/Admin.jsx:5061-5095`.
- Schedule dùng `frequency` hoặc `seconds`, cùng workflow ID: `frontend/src/views/Admin.jsx:4918-4938`.
- Validator trong `ui/src/lib/triggers.ts:33-99` chỉ giữ phần tử có `name` hợp lệ, bỏ phần tử sai và đếm riêng từng mảng. Mảng vắng/null được xem như rỗng; thuộc tính mảng sai định dạng được tính là một mục bị bỏ.
- Trang `/triggers` dùng các cột tên, workflow, môi trường, trạng thái, URL che hoặc tần suất: `ui/src/components/triggers-page.tsx:27-194`. URL chỉ hiện dấu `…` kèm tối đa 4 ký tự cuối (`ui/src/lib/triggers.ts:20-30`); mọi ô văn bản được cắt ngắn.

## Hàng chờ duyệt

- Đọc tối đa 20 workflow từ `GET /api/v1/workflows`, chỉ dùng `id` và `name`; sau đó đọc danh sách execution theo từng workflow từ `GET /api/v2/workflows/{id}/executions`.
- Tối đa 3 request execution chạy đồng thời. Chỉ giữ lượt chạy có `status === "WAITING"` hoặc có `results[].status === "WAITING"`.
- Dữ liệu được dùng/hiển thị giới hạn ở `id`, `name`, `execution_id`, `status`, `started_at` và `results[].status`. Không hiển thị nội dung action.
- Mỗi dòng liên kết tới `/workflows/[id]/executions/[executionId]` với prefetch tắt. Trang chi tiết hiện có là `ui/src/app/workflows/[id]/executions/[executionId]/page.tsx`.
- Luồng và giới hạn: `ui/src/components/approvals-page.tsx:25-78`; validator dữ liệu: `ui/src/lib/approvals.ts:20-82`; route: `ui/src/app/approvals/page.tsx`.
- Nguồn khảo sát endpoint và trạng thái chờ: `docs/MILESTONE-4-SURVEY.md:38`.

## Inspector và ngôn ngữ

- `/dev/api-shape` bổ sung cấu trúc của `/api/v1/triggers`, chỉ hiển thị tên trường được cho phép và `typeof`; không hiển thị giá trị. Trường ngoài danh sách an toàn chỉ được biểu thị bằng `đã ẩn`: `ui/src/components/dev/api-shape-inspector.tsx:14-120`.
- Chuỗi chỉ dùng trên hai trang mới có bản dịch `vi` và `en`: `ui/src/lib/i18n.tsx:20-46`, `ui/src/lib/i18n.tsx:168-194`.

## Kiểm tra

- Xác nhận bằng `npm run typecheck`, `npm run lint` và `npm run build` trong `ui/`.
- Chưa xác minh response thực tế của backend; cấu trúc trigger ở trên là dự kiến, không phải cam kết schema runtime.
