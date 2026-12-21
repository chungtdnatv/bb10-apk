# Teams10 trên BB10 — khảo sát cuộc gọi độc lập

Đối chiếu Teams10 1.1.2.24 với [MessengerX d656a9f](https://github.com/MN1356/MessengerX/tree/d656a9fa02d254f22929218950ab39d05bbe9441). Đây là thiết kế thử nghiệm. Chưa có kết quả đàm thoại trên Passport.

## Điểm có thể dùng lại

- [CallMedia.cpp](../apps/Teams10/src/CallMedia.cpp) đã có PCM mono 16 kHz, 16 bit, 640 byte mỗi 20 ms, camera NV12 320×240 và đầu ra RGB. Vòng gửi một khung rồi chờ phản hồi qua TLS phụ thuộc độ trễ mỗi lượt. Khi chuyển sang mạng di động cần tách luồng thu và phát, thêm bộ đệm chống giật và bỏ khung video trễ.
- [teams_bridge.py](../apps/Teams10/scripts/teams_bridge.py) mở liên kết Teams trong trình duyệt Linux và kết nối các thiết bị âm thanh. Bỏ lệnh mở trình duyệt sẽ không tạo được cuộc gọi Teams.
- [MessengerX backend_calls.cpp](https://github.com/MN1356/MessengerX/blob/d656a9fa02d254f22929218950ab39d05bbe9441/src/backend_calls.cpp#L144) giao tiếp nội bộ qua loopback. [webrtc_call.go](https://github.com/MN1356/MessengerX/blob/d656a9fa02d254f22929218950ab39d05bbe9441/backend/internal/client/webrtc_call.go#L84) dùng Pion WebRTC và logic báo hiệu riêng của Meta. Tham khảo kiến trúc, lưu ý mã MessengerX có giấy phép AGPL-3.0-or-later.

## Thử nghiệm A — gọi từ chat, người nhận mở liên kết

1. Chạy hai đầu thử nghiệm âm thanh trước. Dùng [Go QNX](https://github.com/XIAZY/go-qnx) và Pion trên ARMv7. Kết nối với giao diện bằng IPC riêng, kiểm tra quyền truy cập. Mã hóa Opus, khử vọng và dùng DTLS-SRTP. Kiểm tra bắt tay, jitter và phát hai chiều trước khi thêm camera.
2. Khi người gọi xác nhận, tạo phòng tạm qua HTTPS, gửi liên kết mời qua chat. Người nhận mở trang WebRTC trên trình duyệt hiện đại, xác nhận tham gia và cấp quyền mic. Hạn chế người tham gia bằng đăng nhập hoặc duyệt thủ công. Không dùng lượt GET đầu tiên để xác nhận vì Teams có thể tải trước liên kết để tạo bản xem trước.
3. Dịch vụ ghép nối trao đổi SDP/ICE. Thử kết nối trực tiếp, rồi thử TURN khi hai bên ở hai mạng khác nhau. Giới hạn thời gian và số người. Không lưu nội dung âm thanh, thông tin đăng nhập hay liên kết mời trong nhật ký.
4. Kiểm tra 5 phút thoại hai chiều, tắt mic, mất mạng, kết thúc từ cả hai đầu và trả mic cho hệ thống. Sau đó thử H.264 320×240, 10–15 fps. Người nhận chỉ nhận tin nhắn mời, không có chuông cuộc gọi Teams.

## Thử nghiệm B — đổ chuông trong Teams chính thức

Xác minh điều kiện thuê bao và chính sách của tổ chức trước. Dùng tài khoản thử nghiệm được cấp quyền với [ACS dành cho người dùng Teams](https://learn.microsoft.com/azure/communication-services/concepts/interop/teams-user-calling) và [quy trình định danh Microsoft Entra](https://learn.microsoft.com/azure/communication-services/quickstarts/manage-teams-identity). Chạy SDK trên máy Windows tương thích. Xác nhận người nhận thấy đúng danh tính trên ứng dụng Teams và cuộc gọi hai chiều hoạt động.

Kiểm tra riêng [Raw Media](https://learn.microsoft.com/azure/communication-services/quickstarts/voice-video-calling/get-started-raw-media-access?pivots=platform-windows) cho cuộc gọi Teams 1:1 với đúng phiên bản SDK. Chỉ nối Passport khi đã chứng minh có thể đưa PCM vào và lấy PCM ra, kiểm tra điều kiện hỗ trợ triển khai từ xa. Không giả định SDK máy khách chạy được dưới dạng dịch vụ không giao diện. Nếu SDK hoặc chính sách chặn, dừng thử nghiệm này. Cần phương án riêng cho đánh thức app khi có cuộc gọi đến.

[Danh sách nền tảng được Microsoft hỗ trợ](https://learn.microsoft.com/azure/communication-services/concepts/voice-video-calling/calling-sdk-features) không liệt kê QNX/BB10. Không giả định quyền chat Teams10 hiện tại cấp quyền sử dụng ACS. Phương án B vẫn cần một thiết bị hoặc máy chủ chạy SDK.
