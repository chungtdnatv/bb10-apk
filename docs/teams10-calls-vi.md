# Gọi từ Teams10 trên BlackBerry 10

Bản 1.1.2.17 có thêm [cầu nối Linux thử nghiệm](teams10-linux-vi.md). Phần dưới mô tả chế độ QR của 1.1.2.16 và phương án gateway độc lập.

## Bản thử nghiệm

Trong chat riêng, chọn biểu tượng điện thoại hoặc máy quay. Kiểm tra tên
đăng nhập Microsoft 365 (UPN) trước khi tạo mã QR. Nếu hồ sơ thiếu UPN,
nhập thủ công. Quét bằng điện thoại có Teams, đăng nhập bằng tài khoản
người gọi và kiểm tra lại người nhận trước khi xác nhận. Có thể chép
liên kết sang máy tính. Không gửi mã cho người nhận vì liên kết trỏ tới
chính tài khoản của họ. Chat nhóm không hiển thị hai nút này.

Mã được tạo trong RAM bằng [Nayuki QR Code generator 1.8.0](https://github.com/nayuki/QR-Code-generator/tree/v1.8.0/c)
(MIT, mã nguồn và giấy phép ở src/qr). Liên kết chứa UPN, không chứa
token. Thao tác chép thay thế nội dung clipboard và liên kết có thể còn
trong clipboard sau khi đăng xuất. Không dùng dịch vụ QR bên ngoài.

## Muốn đàm thoại ngay trên Passport

Liên kết [Teams deep link](https://learn.microsoft.com/en-us/microsoftteams/platform/concepts/build-and-test/deep-link-teams)
chỉ chuyển yêu cầu sang Teams. BB10 chưa thu phát âm thanh, hình ảnh,
đổ chuông hay nhận cuộc gọi. Không có SDK Teams Calling dành cho QNX
trong dự án. Không thể chỉ thêm quyền micro và camera để gọi Teams.

Một hướng thử nghiệm cho tổ chức có hạ tầng riêng là cho người dùng
tham gia **cuộc họp** qua gateway trên nền tảng được Microsoft hỗ trợ.
Trước tiên kiểm chứng quyền tenant, giấy phép, quy định xử lý media và
khả năng tham gia cuộc họp thử bằng
[bot xử lý media](https://learn.microsoft.com/en-us/microsoftteams/platform/bots/calls-and-meetings/requirements-considerations-application-hosted-media-bots).
Bot có danh tính riêng. Cách này không thay thế cuộc gọi cá nhân dưới
danh tính người dùng. Chưa có gateway trong bản này.

Nếu được phép triển khai, thử âm thanh hai chiều trước trên thiết bị thật
với micro, loa, chống vọng, bộ đệm jitter và đường truyền media mã hóa.
Kiểm tra độ trễ và mất gói trước khi thêm camera, codec video và chuyển
camera. Tách quyền và phiên gateway khỏi đăng nhập chat. Chỉ yêu cầu
quyền cảm biến khi có tính năng sử dụng chúng.

## Kiểm tra trên máy

- Chat riêng có và thiếu UPN, tên dài, chat nhóm, đóng rồi đổi cuộc trò chuyện.
- Đổi UPN sau khi tạo QR phải ẩn mã cũ. Thử tài khoản có dấu cộng.
- Quét hai mã bằng Android, kiểm tra Teams hiển thị đúng người, chế độ
  thoại hoặc video, thử hủy trước khi gọi và thử tenant chặn cuộc gọi.
- Kiểm tra bàn phím, cuộn, nút đóng và bản nháp tin nhắn trên Passport.
