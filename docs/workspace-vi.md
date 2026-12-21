# Quản lý ứng dụng BB10

Chạy lệnh ở thư mục có bb10.py. Dùng Python 3.10 trở lên. Build native dùng Docker hoặc SDK BB10. Trên Ubuntu, cài qtdeclarative5-dev-tools để lint QML, g++, libsqlite3-dev, libssl-dev và Node.js cho kiểm thử. Có thể đặt BB10_QMLLINT trỏ đến qmllint Qt5. Máy thiếu công cụ sẽ hiện syntax_lint=false. Bản này có thể dùng .tools/qmllint và .tools/include, .tools/lib cục bộ.

| Đường dẫn | Vai trò |
| --- | --- |
| apps/TênApp/ | Source có bb10.json, bar-descriptor.xml, src, assets, scripts và tests nếu có |
| apps/Zalo10Headless/ | Service thuộc Zalo10 qua companions, build cùng Zalo10 |
| shared/ và bb10kit/ | Thành phần dùng chung và công cụ đóng gói |
| templates/cascades/ | Mẫu app mới có trang báo lỗi QML bằng C++ |
| originals/TênApp/SHA256/ | Bản gốc nhập mới, giữ nguyên byte, lưu cục bộ |
| original-apps/ | Kho cũ. Các file sinh trong work được phân loại legacy |
| apps/TênApp/build/ | File trung gian của app |
| dist/TênApp/phiên-bản/SHA256/ | BAR và build.json từ lệnh build |
| dist/apk/TênApp/SHA-gốc/SHA-kết-quả/ | APK sau xử lý kèm liên kết tới bản gốc |
| dist/*.bar | Bản xuất nhanh tương thích script cũ, có thể bị thay thế |
| builds/ và updates/ | Gói lưu theo phiên bản và manifest OTA. Chỉ manifest đang công bố xác định bản OTA hiện hành |
| work/ và APK ở gốc repo | Dữ liệu cũ còn dùng bởi script Windows. Tra cứu qua legacy |

## Tìm app và sửa

```sh
python3 bb10.py find --kind source
python3 bb10.py find --kind source Teams
python3 bb10.py locate Teams10 ChatPage.qml
python3 bb10.py locate Teams10 'setScene'
python3 bb10.py check Teams10
python3 bb10.py build Teams10
python3 bb10.py test Teams10
```

Dùng đúng tên trong apps. Chỉ locate tìm cả nội dung file và các service được khai báo. find đọc trực tiếp trên đĩa, không cần cập nhật chỉ mục. Chạy find --kind source để tránh phải băm các file lớn. Nếu kết quả chỉ có BAR, kiểm tra nhánh Git và nguồn dự án trước khi sửa.

## Tạo mới

```sh
python3 bb10.py create Radio10 --id com.example.Radio10 --name "Radio Việt"
python3 bb10.py check Radio10
python3 bb10.py build Radio10
python3 bb10.py test Radio10
```

Thay ID ví dụ bằng ID riêng. Không dùng lại package của app khác. Dùng đường dẫn Archived được in sau khi build thành công để chạy `python3 bb10.py check Radio10 --bar "đường-dẫn.bar"`. Lệnh verify chỉ kiểm tra cấu trúc gói. Lệnh check đối chiếu thêm package, phiên bản, entry point, QML và JS. Với bản lưu có build.json mới, công cụ còn so SHA-256 của source ứng dụng và service. Dấu vân tay này không bao gồm SDK và shared. Với BAR cũ chưa có bản ghi, không thể chứng minh C++ xuất phát từ đúng commit.

## Nhập và tra cứu

```sh
python3 bb10.py import-original Radio10 /path/Radio10.bar
python3 bb10.py archive-apk FacebookLite /path/original.apk /path/result.apk
python3 bb10.py find --kind original
python3 bb10.py find --kind build Hello10
python3 bb10.py find --kind release Teams10 1.1.2.22
python3 bb10.py find 37badacad352
python3 bb10.py find --json > /tmp/bb10-inventory.json
```

archive-apk lưu cặp đầu vào và kết quả do người dùng chỉ định, không tự xác nhận quan hệ giữa hai file. Chạy các công cụ APK cũ trong thư mục riêng cho từng app vì chúng có thể dùng chung tên work/fixed.apk. Không ghi đè bản gốc. Mục release chỉ vị trí trong builds. Chưa chắc gói đã được đẩy lên GitHub. Dữ liệu originals và dist cần sao lưu riêng.

Xem [skill build](../.agents/skills/bb10-bar/SKILL.md), [xử lý lỗi](troubleshooting.md) và [OTA](ota-vi.md).
