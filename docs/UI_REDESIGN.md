# Cập nhật giao diện LAN Media

Giao diện được thiết kế lại với xanh đêm, xanh ngọc và xanh mint. Sidebar desktop mở rộng có nhãn; các khung nội dung tách lớp; ảnh nền phong cảnh dùng xuyên suốt chat, trang gọi, màn hình gọi, hồ sơ và đăng nhập. Mã nguồn được cập nhật trực tiếp trong dự án React hiện tại. Các màu nhấn cá nhân đã lưu vẫn được giữ; màu mặc định mới là xanh ngọc.

## Các màn hình đã rà soát

| Trang | Đường dẫn | Nội dung cập nhật |
| --- | --- | --- |
| Đăng nhập | /login | Minh họa giao tiếp, hiện/ẩn mật khẩu, trạng thái gửi và lỗi, kiểm tra và lưu máy chủ. |
| Đăng ký | /register | Biểu mẫu tiếng Việt, xác nhận mật khẩu, gợi ý và kiểm tra dữ liệu. |
| Tin nhắn | /chat | Các panel tách lớp; dải thành viên trực tuyến mở chat thật; nền phong cảnh, bong bóng tin nhắn và composer nổi; chi tiết mở thành ngăn bên trên màn hình nhỏ. |
| Danh bạ | /contacts | Thẻ liên hệ với avatar lớn, hàng thao tác riêng, lưới hai cột trên điện thoại; tìm kiếm, lọc và gọi trực tiếp. |
| Cuộc gọi | /calls | Banner phong cảnh lớn, nút bắt đầu chuyển focus đến tìm người, thẻ liên hệ và cột lịch sử riêng trên desktop. |
| Hộp thoại cuộc gọi | Toàn ứng dụng | Màn hình phong cảnh; bố cục lời mời và người gọi tách hai vùng; cụm điều khiển nổi; sân khấu video và camera cá nhân. Nhận/từ chối, thời lượng, mic/camera/âm thanh và Escape vẫn nối với bộ điều khiển WebRTC. |
| Tệp chia sẻ | /files | Tìm kiếm, phân loại, danh sách/lưới, tiến độ và chọn rõ cuộc trò chuyện nhận tệp. |
| Hồ sơ | /profile | Thông tin tài khoản, vai trò, ngày tham gia và đăng xuất. |
| Cài đặt | /settings | Tổng quan, mạng/thiết bị, thông báo trong ứng dụng, tài khoản và giao diện. |

Điều hướng đồng bộ URL và nút Back/Forward. Các hộp thoại dùng phần tử dialog của trình duyệt để quản lý bàn phím và focus. Giao diện sáng/tối, màu nhấn, khoảng cách và cỡ chữ được lưu trên trình duyệt. Danh bạ tải lại khi chuyển trang để nhận các thành viên mới đăng ký.

Lịch sử cuộc gọi hiển thị các cuộc gọi quan sát được trong phiên trình duyệt, tối đa 50 mục, lưu riêng theo tài khoản; đây không phải lịch sử đồng bộ từ máy chủ.

FileApi tải lên dùng địa chỉ máy chủ đã cấu hình. Vite build dùng React production runtime và tải phần workspace theo nhu cầu.

## Chạy và kiểm tra

Khởi động ứng dụng theo README:

```powershell
npm.cmd run dev
```

Các lệnh kiểm tra:

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npm.cmd run test:ui
```

Bộ kiểm tra UI cần frontend đang chạy. Playwright tự nhận HTTP/HTTPS và cổng từ .env; có thể đặt UI_BASE_URL để dùng địa chỉ khác. Cấu hình tìm Chrome/Edge/Chromium trong các đường dẫn thông dụng; đặt UI_CHROME_PATH để chỉ định file thực thi. Nếu chưa có trình duyệt phù hợp, cài Chromium của Playwright bằng npm.cmd exec playwright install chromium.

Bộ UI dùng API và WebSocket giả lập để kiểm tra lặp lại các màn hình, dữ liệu có/rỗng/lỗi, tìm kiếm, tải lên, bàn phím, hộp thoại, cuộc gọi và mất kết nối. Kiểm tra bố cục ở 320, 390, 768, 1024 và 1440 px; hai kích thước chính là 390 × 844 và 1440 × 960.

Kiểm tra với máy chủ và MySQL thật:

```powershell
$env:LAN_MEDIA_LIVE_UI = '1'
npm.cmd run test:ui:live
Remove-Item Env:LAN_MEDIA_LIVE_UI
```

Bài live tạo hai tài khoản tạm, đăng ký qua giao diện, gửi tin nhắn WebSocket, truyền tệp và đối chiếu nội dung tải xuống, kết nối video/thoại giữa hai phiên Chrome, thao tác mic/camera rồi kết thúc. Tài khoản, cuộc trò chuyện và tệp thử nghiệm được dọn theo đúng tên ngẫu nhiên của lần chạy.

Mic và camera trong bài live là thiết bị giả lập của Chrome. Kiểm tra này chưa thay thế việc thử thiết bị vật lý, trình duyệt khác hoặc hai máy trên mạng LAN.

Ảnh chụp nằm trong .ui-review/screenshots/. Mở .ui-review/v2/index.html để so sánh 24 màn hình trước/sau ở desktop và điện thoại. Ảnh trước nằm trong .ui-review/v2/before/. Trace và ảnh lỗi nằm trong .ui-review/test-results/ hoặc .ui-review/live-test-results/ cho bài live; tách hai thư mục để tránh đụng file khi chạy hai bộ kiểm tra. Thư mục .ui-review được Git bỏ qua.

## Kết quả kiểm tra trong lần cập nhật

- TypeScript frontend và backend: thành công.
- Build frontend và backend: thành công.
- Bộ kiểm tra backend hiện có: 16/16 bài thành công ở lượt cập nhật trước; lượt thiết kế lại này không sửa backend.
- Kiểm tra giao diện: 23/23 bài thành công, gồm bốn bài mới kiểm tra nút bắt đầu cuộc gọi, mở chat từ dải trực tuyến và focus/Escape của ngăn chi tiết ở 320, 390, 768, 1440 px.
- Kiểm tra live hai phiên trình duyệt: thành công; thoại và video đều kết nối.

## Tài liệu tham khảo

- [W3C: Modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) — bàn phím, giới hạn focus và khôi phục focus.
- [LiveKit components trên GitHub](https://github.com/livekit/components-js) — tham khảo cấu trúc giao diện cuộc gọi và các vùng điều khiển.
- [Playwright WebSocketRoute](https://playwright.dev/docs/api/class-websocketroute) — giả lập tín hiệu và kiểm tra trạng thái cuộc gọi.

## Ảnh nền được tạo cho giao diện

Tệp: frontend/public/backgrounds/teal-landscape.png. Tạo bằng công cụ imagegen tích hợp của Codex; ảnh trang trí, không chứa chữ hoặc dữ liệu người dùng. Bản gốc PNG được dùng chung và trình duyệt có thể tái sử dụng cache giữa các trang. CSS thêm lớp phủ riêng cho chế độ sáng/tối và màn hình gọi.

Prompt tạo ảnh:

> Create a single premium abstract landscape wallpaper to be used as the atmospheric background of a modern communication web app. Landscape format, wide 16:9 composition. A serene sculptural landscape made from softly layered translucent glass and matte mineral surfaces: flowing emerald and deep teal ridges along the lower third, pale cool mint and foggy blue sky in the upper two thirds, restrained warm apricot light at the distant right horizon. Subtle paper-grain texture, expensive editorial art direction, soft diffused light, elegant and calm, sophisticated original digital art, gentle curves and strong sense of depth. Wide quiet open space across the center for chat content to overlay. Rich teal shadows at the edges, light mist through the center, no high contrast busy details. No text, no lettering, no logos, no icons, no people, no app UI, no frames. This is the actual finished background artwork, not a mockup of an interface.

## Các tệp chính của lần thiết kế lại

- frontend/src/styles/experience.css: hệ bố cục và màu chung, responsive, các panel chat và trang gọi.
- frontend/src/styles/call-theme.css: toàn bộ bố cục màn hình gọi.
- frontend/src/pages/DemoWorkspace.tsx: sidebar có nhãn, header theo trang, banner và các cột ở trang gọi.
- frontend/src/pages/ChatPage/ChatPage.tsx: dải trực tuyến, mở chat, focus và Escape của ngăn chi tiết.
- frontend/src/components/call/CallDialog.tsx: vùng lời mời, người gọi và cụm điều khiển cuộc gọi.
- frontend/src/pages/LoginPage/LoginPage.css: màu và nền đăng nhập/đăng ký, banner hiển thị cả trên điện thoại.
