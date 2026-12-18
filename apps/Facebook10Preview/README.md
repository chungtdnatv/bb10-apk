# Facebook10 Preview 1.0.0.1

Thử nghiệm riêng cho BB10. Chỉ mở https://www.facebook.com/ bằng trình duyệt hệ thống sau khi bấm nút. Không đọc phiên, không đồng bộ bảng tin hoặc thông báo. Trình duyệt BB10 có thể không còn tương thích. Không bỏ qua cảnh báo TLS.

Đối chiếu [BBerryLife/Facebook10](https://github.com/BBerryLife/Facebook10/tree/f8372f83d9e196248311184a6bee74386f90bac6), biểu tượng 114x114 của dự án gốc, GPLv3 trong licenses/Facebook10-GPLv3.txt. Phần khởi động và đóng gói từ templates/cascades. Cloud (ChungTD) thay luồng đăng nhập và tách ID. Xem patches/Facebook10 để đối chiếu với mã gốc.

Chạy từ gốc bb10-apk

    python3 bb10.py build Facebook10Preview --image local/teams10-sdk:60ddcfc3
    python3 apps/Facebook10Preview/tests/security.py dist/Facebook10Preview-unsigned.bar

## OTA

Mở Cập nhật OTA để kiểm tra phiên bản trên nhánh bb10-bar-toolkit. Ứng dụng cần Internet để đọc thông tin phát hành và quyền truy cập tệp dùng chung để lưu BAR trong Downloads. Bộ cập nhật kiểm tra ID ứng dụng, URL, kích thước và SHA-256. Cần trình cài BAR tương thích để hoàn tất cài đặt. Không tự cài ngầm. Bản 1.0.0.0 cần nâng cấp thủ công lần đầu.
