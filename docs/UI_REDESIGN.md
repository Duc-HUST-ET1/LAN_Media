# Giao diện LAN Media

Bố cục là các khung trắng bo tròn trên nền xanh nhạt. Bảng màu và các quy tắc sử dụng lấy từ hồ sơ "Chat & Messaging App" của skill `ui-ux-pro-max`. Điểm nhận diện lấy ý tưởng từ sợi cáp mạng LAN: mỗi thành viên mang màu của một trong tám sợi dây trong cáp (bốn sợi trơn, bốn sợi trắng có sọc), kể cả khung của họ trong cuộc gọi.

## Nền tảng

| Thành phần | Lựa chọn | Nơi khai báo |
| --- | --- | --- |
| Màu | Xanh dương `#2563eb`, chữ `#0f172a`, nền `#eaf0fb`, khung trắng, xanh lá trực tuyến `#10b981` | `frontend/src/styles/variables.css` |
| Chữ | [Be Vietnam Pro](https://fontsource.org/fonts/be-vietnam-pro) (OFL-1.1) | `frontend/src/styles/fonts.css` |
| Icon | [Phosphor](https://phosphoricons.com) (MIT) | `frontend/src/components/common/Icon.tsx` |
| Nút, ô nhập, hộp thoại, menu, thông báo | [shadcn/ui](https://ui.shadcn.com) kiểu `base-nova` (MIT), dựng trên Base UI và Tailwind CSS 4 | `frontend/src/components/ui/`, `frontend/src/styles/app.css` |
| Màu thành viên | Tính từ ID, giống nhau trên mọi màn hình | `frontend/src/components/common/Avatar.tsx` |

Font và icon được đóng gói cùng ứng dụng nên dùng được khi mạng LAN không có Internet.

Nền sáng/tối, màu nhấn và cỡ chữ áp dụng cho toàn bộ ứng dụng, kể cả trang đăng nhập (`frontend/src/utils/appearance.ts`), và được lưu trên trình duyệt.

## Thành phần shadcn/ui

- Các file trong `components/ui/` lấy từ shadcn, chỉ chỉnh kích thước (nút và ô nhập cao 44 px), icon Phosphor và chữ tiếng Việt. Cần sửa kiểu một loại nút thì sửa ở đây, không viết CSS nút mới.
- Các mẫu dùng lại của ứng dụng nằm trong `components/common/`: `IconButton` (nút icon có chú thích), `FormDialog` (hộp thoại trên máy tính, bảng kéo lên trên điện thoại), `ConfirmDialog`, `SearchField`, `Segmented`, `States`.
- Tên màu trong `variables.css` theo đúng tên của shadcn (`--primary`, `--muted`, `--card`…). Màu nhấn người dùng chọn là `--primary`; khi dùng làm màu chữ thì lấy `--primary-text` để đủ tương phản ở nền tối.
- CSS của từng trang nằm trong `@layer components`, nên class Tailwind đặt trên phần tử luôn được ưu tiên.
- Thêm thành phần mới: `npx shadcn@latest add <tên>` trong thư mục `frontend`, sau đó chỉnh chiều cao về 44 px. Lệnh này cần Internet, còn ứng dụng thì không.

## Các trang

| Trang | Đường dẫn | File chính |
| --- | --- | --- |
| Đăng nhập, đăng ký | `/login`, `/register` | `pages/LoginPage/`, `pages/RegisterPage/` |
| Tin nhắn | `/chat` | `pages/ChatPage/` |
| Danh bạ, cuộc gọi, tệp, cài đặt | `/contacts`, `/calls`, `/files`, `/settings` | `pages/DemoWorkspace.tsx`, `styles/workspace.css` |
| Hồ sơ | `/profile` | `pages/ProfilePage.tsx` |
| Màn hình gọi | Mọi trang | `components/call/`, `styles/call.css` |

Trên màn hình rộng, điều hướng nằm ở cột bên trái. Từ 760 px trở xuống, điều hướng chuyển xuống cạnh dưới và cuộc trò chuyện đang mở chiếm toàn màn hình.

## Hành vi

- Tin nhắn đến khi chưa mở cuộc trò chuyện được đếm ở danh sách và ở mục Tin nhắn. Số đếm nằm trong trình duyệt và mất khi tải lại trang, vì máy chủ chưa lưu trạng thái đã đọc.
- Trên điện thoại, nút Quay lại của máy đưa từ cuộc trò chuyện về danh sách. Kéo thanh ở đầu bảng tạo nhóm xuống để đóng.
- Cuộc gọi đến hiện thành thẻ giữa màn hình trên máy tính và toàn màn hình trên điện thoại. Không nút nào được chọn sẵn, nên đang gõ tin nhắn mà nhấn Enter thì không vô tình trả lời.
- Trong cuộc gọi, viền xanh lá báo ai đang nói. Hai bên báo cho nhau việc tắt mic và tắt camera qua kênh dữ liệu WebRTC. Độ trễ là số đo thật của kết nối, cập nhật mỗi 3 giây.
- Trong cuộc gọi video, khung camera của bạn kéo được sang bốn góc; bấm vào khung hoặc nhấn Enter cũng chuyển góc.
- Bấm ảnh đại diện để mở menu tài khoản: hồ sơ, giao diện, đổi nền sáng/tối, đăng xuất.
- Xóa thành viên khỏi nhóm và thu hồi phiên đăng nhập đều hỏi lại trước khi thực hiện.
- Trang đăng ký báo lỗi ngay dưới từng ô.

Lịch sử cuộc gọi chỉ gồm các cuộc gọi trong phiên trình duyệt hiện tại, tối đa 50 mục.

## Kiểm tra

```bash
npm run typecheck
npm test
npm run test:ui
```

`test:ui` cần ứng dụng đang chạy. Lần đầu, cài trình duyệt kiểm thử bằng `npx playwright install chromium`. Đặt `UI_BASE_URL` để dùng địa chỉ khác, `UI_CHROME_PATH` để dùng trình duyệt khác.

Kiểm tra với hai tài khoản thật (đăng ký, nhắn tin, gửi tệp, gọi video và gọi thoại):

```bash
LAN_MEDIA_LIVE_UI=1 npm run test:ui:live
```

Bài này tạo hai tài khoản tạm trong database đang dùng rồi tự xóa. Mic và camera là thiết bị giả lập, nên vẫn cần thử trên máy thật. Ảnh chụp nằm trong `.ui-review/screenshots/`.
