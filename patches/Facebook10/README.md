# Rà soát Facebook10

Phạm vi là mã công khai của BBerryLife/Facebook10 tại f8372f83d9e196248311184a6bee74386f90bac6. Không đăng nhập tài khoản thật, không chạy core/fbcore hoặc core/fblogin. Không có bằng chứng kết luận tài khoản đã bị lấy cắp.

| Vị trí trong bản gốc | Nhận xét |
|---|---|
| assets/Facebook10Login.qml dòng 248–270, 356–404 | Giữ mật khẩu trong thuộc tính QML để thử lại và có thể chuyển sang core khác khi lỗi. Có tùy chọn nhập cookie.txt. |
| tools/fblogin/main.go dòng 85–140, 321–365 | Dịch vụ trên loopback cho phép CORS rộng, không kiểm tra danh tính bên gọi trong wrap. Cookie phiên được chuyển đến dịch vụ HTTP cục bộ. |
| assets/fb10api.js và src/applicationui.cpp dòng 50–52, 239–240, 381–439 | Lỗi có thể kèm URL hoặc một phần phản hồi. Log có thể được ghi ra vùng chia sẻ. |
| core/fbcore | Chưa thấy mã nguồn tương ứng trong repo. Không xác minh được nơi lưu, cách bảo vệ hay thu hồi phiên. |

Bản vá cách ly hoàn toàn luồng cũ bằng cách thay điểm vào và giới hạn tài nguyên đóng gói. Mã cũ và hai binary vẫn nằm trong checkout gốc nếu áp patch. Không chạy thủ công. Bản vá không sửa nội bộ hai binary. Kiểm tra áp dụng trên checkout sạch tại commit trên bằng git apply --check browser-only.patch. Bản đã build dùng dự án CMake trong apps/Facebook10Preview, không dùng qmake gốc.

Trước khi bật tính năng native cần nguồn core có thể build lại và cơ chế ủy quyền được Meta hỗ trợ cho từng quyền dữ liệu, kiểm tra hết hạn, thu hồi phiên và đăng xuất. Đăng nhập web không tự cấp quyền đọc bảng tin cá nhân. Nếu từng dùng bản cũ, kiểm tra các phiên trong Trung tâm tài khoản và xóa cookie.txt do mình tạo nếu còn.
