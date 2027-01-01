# Giao diện LAN Media

Bố cục là các khung trắng bo tròn trên nền xanh nhạt. Bảng màu và các quy tắc sử dụng lấy từ hồ sơ "Chat & Messaging App" của skill `ui-ux-pro-max`. Điểm nhận diện lấy ý tưởng từ sợi cáp mạng LAN: mỗi thành viên mang màu của một trong tám sợi dây trong cáp (bốn sợi trơn, bốn sợi trắng có sọc), và hai người trong cuộc gọi được nối bằng một sợi dây có tín hiệu chạy qua.

## Nền tảng

| Thành phần | Lựa chọn | Nơi khai báo |
| --- | --- | --- |
| Màu | Xanh dương `#2563eb`, chữ `#0f172a`, nền `#eaf0fb`, khung trắng, xanh lá trực tuyến `#10b981`, cam tín hiệu cuộc gọi `#f97316` | `frontend/src/styles/variables.css` |
| Chữ | [Be Vietnam Pro](https://fontsource.org/fonts/be-vietnam-pro) (OFL-1.1) | `frontend/src/styles/fonts.css` |
| Icon | [Phosphor](https://phosphoricons.com) (MIT) | `frontend/src/components/common/Icon.tsx` |
| Màu thành viên | Tính từ ID, giống nhau trên mọi màn hình | `frontend/src/components/common/Avatar.tsx` |

Font và icon được đóng gói cùng ứng dụng nên dùng được khi mạng LAN không có Internet.

Nền sáng/tối, màu nhấn và cỡ chữ áp dụng cho toàn bộ ứng dụng, kể cả trang đăng nhập (`frontend/src/utils/appearance.ts`), và được lưu trên trình duyệt.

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
- Trong cuộc gọi video, khung camera của bạn kéo được sang bốn góc; bấm vào khung hoặc nhấn Enter cũng chuyển góc.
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
