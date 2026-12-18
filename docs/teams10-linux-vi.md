# Teams10 1.1.2.17 · Cầu nối cuộc gọi thử nghiệm

Máy Linux chạy Teams Web trong trình duyệt hỗ trợ Teams. Passport là thiết bị
âm thanh và hình ảnh qua Wi-Fi. Máy tính xử lý tài khoản, gọi, nhận, tắt mic
trong Teams và kết thúc cuộc gọi. BB10 chưa đăng ký nhận cuộc gọi độc lập.

Tham khảo [MessengerX d656a9f](https://github.com/MN1356/MessengerX/tree/d656a9f):
src/call_audio.cpp và src/call_video.cpp tách xử lý QNX khỏi phần WebRTC.
backend/internal/client/webrtc_call.go gắn với dịch vụ Meta. Teams10 dùng
cầu nối riêng, không dùng giao thức Meta, không kèm backend MessengerX.

## Chuẩn bị máy Linux

- Cùng mạng LAN riêng, Python 3.13+ có ssl.HAS_PSK, pactl và pacat
  (pulseaudio-utils), PulseAudio hỗ trợ module-null-sink và module-remap-source.
  Kiểm tra bằng lệnh dưới. Không chạy script bằng root.
- Đăng nhập Teams Web trên trình duyệt mặc định. Cắm tai nghe vào Passport
  để giảm vọng. Chỉ cho phép TCP 49310 từ IP Passport trên mạng riêng.
- Nếu cần video, dùng phiên X11, FFmpeg có x11grab, xwininfo và một webcam
  ảo v4l2loopback đã cấu hình để nhận YUYV 320×240. Chọn đúng thiết bị
  loopback, không dùng camera vật lý. Mở cửa sổ chỉ chứa Teams, chạy
  xwininfo và bấm vào cửa sổ đó để lấy ID. Giữ cửa sổ hiển thị riêng,
  không mở nội dung nhạy cảm hay đặt cửa sổ khác lên trên. Cầu nối lấy
  hình cửa sổ X11, có thể thấy cả giao diện, thông báo và phần bị che.
  Kiểm tra ID nếu trình duyệt mở cuộc gọi trong cửa sổ khác.

Các lệnh ví dụ, thay IP máy tính, số thiết bị và ID cửa sổ thực tế.

```sh
python3 -c 'import ssl; assert ssl.HAS_PSK'
pactl info
python3 teams_bridge.py --bind 192.168.1.30
```

Để gọi video, chạy lệnh sau thay cho lệnh thoại.

```sh
python3 teams_bridge.py --bind 192.168.1.30 --camera /dev/video10 --window 0x4a00007
```

## Kết nối và ngắt

1. Mở chat riêng trên Teams10, chọn thoại hoặc video, bấm **Kết nối Teams trên Linux**.
2. Kiểm tra UPN người nhận. Nhập IPv4 máy Linux và mã 32 ký tự từ cửa sổ
   lệnh trong 180 giây. Mã dùng một lần cho TLS 1.2 PSK, giữ kín. Mỗi
   lần thử lại cần chạy lại script. Chọn kết nối để bắt đầu truyền mic
   và camera nếu đã chọn video. Cấp quyền cảm biến trên BB10.
3. Cầu nối yêu cầu trình duyệt mở liên kết Teams. Kiểm tra tài khoản và
   người nhận trên máy tính trước khi xác nhận. Chọn micro **Teams10Mic**,
   loa **Teams10Speaker**, camera loopback cho video. Nếu Teams không cho
   chọn loa, chuyển luồng phát riêng của trình duyệt sang Teams10Speaker
   bằng pavucontrol. Không chuyển toàn bộ âm thanh máy. Kiểm tra để tránh
   dùng nhầm mic hoặc camera mặc định của PC. Nếu Teams mở cửa sổ khác,
   chọn lại đúng ID và chạy lại hoặc chuyển nội dung sang cửa sổ đã chọn.
4. **Kết thúc cuộc gọi trong Teams trên máy tính**, sau đó bấm **Ngắt thiết bị**
   trên Passport hoặc Ctrl+C ở Linux. Thu nhỏ Teams10 hay đóng bảng gọi
   cũng dừng truyền. Teams trên PC có thể chuyển sang mic/camera mặc định
   nếu thiết bị ảo bị ngắt trước khi kết thúc cuộc gọi.

## Giới hạn và kiểm thử

PCM mono 16 kHz, video NV12 lên và RGB xuống, chưa nén, cần Wi-Fi ổn định
(khoảng 19 Mbit/s cả hai chiều). Không có khử vọng riêng. Hình có thể xoay
hoặc sai tỉ lệ theo camera. Chưa kiểm chứng trên phần cứng Passport, driver
loopback hoặc cuộc gọi Teams thật. Không hỗ trợ gọi trực tiếp qua Microsoft
từ QNX, báo cuộc gọi đến trên BB10 hay điều khiển kết thúc cuộc gọi từ BB10.

Chạy python3 apps/Teams10/tests/test_bridge.py trong repo để kiểm tra TLS,
từ chối mã sai, lọc liên kết và truyền dữ liệu mẫu hai chiều. Khi thử thật,
xác nhận thoại không bật camera, kiểm tra cả hai chiều, mất Wi-Fi, đóng bảng
và thu nhỏ app. Dùng QR hoặc chép liên kết nếu thiết bị không tương thích.
