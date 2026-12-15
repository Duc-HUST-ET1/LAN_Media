# Cập nhật giao diện LAN Media

Giao diện mới dùng hệ màu tím, bố cục rõ ràng, biểu tượng SVG thống nhất và có chế độ tối. Mã nguồn được cập nhật trực tiếp trong dự án React hiện tại.

## Các màn hình đã rà soát

| Trang | Đường dẫn | Nội dung cập nhật |
| --- | --- | --- |
| Đăng nhập | /login | Minh họa giao tiếp, hiện/ẩn mật khẩu, trạng thái gửi và lỗi, kiểm tra và lưu máy chủ. |
| Đăng ký | /register | Biểu mẫu tiếng Việt, xác nhận mật khẩu, gợi ý và kiểm tra dữ liệu. |
| Tin nhắn | /chat | Ba cột trên desktop; danh sách/nội dung riêng trên mobile; tìm kiếm, lọc nhóm, soạn nhiều dòng, gửi và tải tệp. |
| Danh bạ | /contacts | Tìm tên/tài khoản, lọc trực tuyến, mở trò chuyện và gọi trực tiếp. |
| Cuộc gọi | /calls | Danh bạ để gọi thoại/video; lịch sử trong phiên trên thiết bị hiện tại. |
| Hộp thoại cuộc gọi | Toàn ứng dụng | Nhận, từ chối, đổ chuông, kết nối, thời lượng, mic/camera/âm thanh, camera cá nhân và xác nhận kết thúc bằng Escape. |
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

Ảnh chụp nằm trong .ui-review/screenshots/; trace và ảnh lỗi trong .ui-review/test-results/. Thư mục .ui-review được Git bỏ qua.

## Kết quả kiểm tra trong lần cập nhật

- TypeScript frontend và backend: thành công.
- Build frontend và backend: thành công.
- Bộ kiểm tra hiện có: 16/16 bài thành công, gồm MySQL, xác thực, chat và truyền tệp.
- Kiểm tra giao diện: 19/19 bài thành công.
- Kiểm tra live hai phiên trình duyệt: thành công; thoại và video đều kết nối.

## Tài liệu tham khảo

- [W3C: Modal dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/) — bàn phím, giới hạn focus và khôi phục focus.
- [LiveKit components trên GitHub](https://github.com/livekit/components-js) — tham khảo cấu trúc giao diện cuộc gọi và các vùng điều khiển.
- [Playwright WebSocketRoute](https://playwright.dev/docs/api/class-websocketroute) — giả lập tín hiệu và kiểm tra trạng thái cuộc gọi.
