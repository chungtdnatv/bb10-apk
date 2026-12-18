# Teams10 1.1.2.19 · Chat, giao diện và Hub

Bản này gộp phạm vi 1.1.2.18 và 1.1.2.19, nâng trực tiếp từ 1.1.2.17.

## Sử dụng

- Mở chat, chọn ⋮ để ghim, bỏ ghim hoặc tìm tin đã tải. Bấm ☆ khi tìm
  để chỉ xem tin đã lưu. Tìm theo nội dung hoặc tên người gửi, không phân
  biệt hoa thường. Phạm vi tìm thông thường là tối đa 500 tin trong chat.
- Nhấn giữ bong bóng để sao chép, lưu tin yêu thích, trích dẫn hay chuyển
  tiếp văn bản sang một chat có sẵn. Chạm vào ảnh để xem lớn và dùng hai
  ngón tay để phóng to. Không chuyển tiếp tệp và ảnh đính kèm.
- Trích dẫn được chèn vào đầu bản nháp dưới dạng văn bản. Chuyển tiếp
  thêm nội dung vào cuối bản nháp nơi nhận. Kiểm tra nội dung và người
  nhận trước khi bấm gửi. Hai thao tác trên không tạo liên kết Reply hoặc
  Forward gốc trên máy chủ Teams.
- Khi không nhập liệu, S mở tìm kiếm, T và B đi đến đầu và cuối danh sách
  tin đã tải, N sang chat tiếp theo trong danh sách lọc. Trong ô soạn,
  Enter gửi, Shift+Enter thêm dòng khi bàn phím gửi sự kiện Shift.
- Bộ lọc Tất cả, Chưa đọc, Nhóm và Đã ghim nằm ở tab Trò chuyện. Chưa đọc
  dựa trên tin mới quan sát trên BB10 sau lần đồng bộ đầu, có thể khác
  Teams trên máy khác. Chấm tròn chỉ chat chưa đọc, sao chỉ chat ghim.
- Hồ sơ cho phép chọn sáng/tối, ba cỡ chữ tin nhắn và bật dòng xem trước
  Active Frame. Mặc định khung thu nhỏ chỉ hiện số cuộc trò chuyện chưa đọc.

## Dữ liệu trên máy

Bản nháp, sao, ghim và tùy chọn lưu trong bộ nhớ đệm SQLite riêng của
tài khoản. Đăng xuất xóa bộ nhớ đệm. Ảnh trong tin đã lưu có thể hết
hạn khi bộ nhớ ảnh đầy. Clipboard do hệ điều hành quản lý.

Hub dùng ảnh PNG 81×81 của người gửi đã có trong bộ nhớ đệm. Với nhóm,
ứng dụng ghép tối đa bốn ảnh, ưu tiên người gửi nếu có. Đây là ảnh đại
diện tổng hợp, không tải ảnh nhóm tùy chỉnh từ dịch vụ Teams. Khi chưa có
ảnh sẽ dùng hình người hoặc nhóm theo màu. Biểu tượng tài khoản Hub giữ
nguyên. Thay đổi áp dụng khi có thông báo mới.

BB10 yêu cầu Hub đọc được thư mục ảnh. Ảnh thu nhỏ được lưu trong
shared/misc/.Teams10Hub và có thể được ứng dụng khác có quyền đọc vùng
chia sẻ nhìn thấy. Teams10 dọn ảnh khi đăng xuất. Nếu thiếu quyền vùng
chia sẻ hoặc Hub từ chối thư mục, biểu tượng ứng dụng có thể được dùng
thay thế. Cấp quyền Hub và bộ nhớ chia sẻ khi kiểm thử.

## Kiểm tra trên Passport

1. Cài đè, kiểm tra đăng nhập và bộ lọc. Tạo một bản nháp cho mỗi chat,
   mở lại sau khi thoát, thử mất mạng khi gửi, kiểm tra nháp được giữ.
2. Thử chat có ảnh, tên dài, nhiều ngày, cỡ chữ lớn và cả hai giao diện.
   Nhấn giữ, lưu, tìm, bỏ lưu, chuyển tiếp vào chat đã có bản nháp.
3. Thu nhỏ rồi đóng giao diện. Gửi tin từ hai người khác nhau và một nhóm.
   Kiểm tra ảnh cạnh mỗi dòng Hub, số chưa đọc, mở đúng chat khi chạm
   thông báo và không có thông báo lặp. Thử cả khi không có ảnh liên hệ.
4. Đăng xuất và đăng nhập tài khoản khác, kiểm tra dữ liệu cũ không xuất hiện.
