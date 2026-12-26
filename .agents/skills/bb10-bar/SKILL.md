---
name: bb10-bar
description: Tìm đúng source, tạo hoặc sửa một ứng dụng BlackBerry 10 Cascades, build và kiểm tra BAR ARM. Dùng khi ứng dụng tự đóng, không nạp được QML, thiếu giao diện hoặc cần phân biệt bản native, APK và BAR gốc.
---

# Build một ứng dụng BB10

Chạy từ thư mục có bb10.py. Xem docs/workspace-vi.md và docs/validation.md. Dùng tên thư mục chính xác thay cho APP.

## Chọn source

1. Kiểm tra git status --short --branch. Chạy python3 bb10.py find --kind source APP và python3 bb10.py check APP. Đọc apps/APP/bb10.json, bar-descriptor.xml, README và script build. Ghi lại đường dẫn, package, version, UI và service. Dùng python3 bb10.py locate APP main.qml hoặc tìm chuỗi lỗi. Với Zalo10, Zalo10Headless là thành phần phụ.
2. Nếu chỉ có BAR/APK, tìm thêm bằng python3 bb10.py find APP, git branch -a và git log --all --name-only -- "apps/*APP*". Khi chưa có đúng mã nguồn, nêu phần còn thiếu. Không lấy app tên gần giống. Với yêu cầu tạo mới, dùng python3 bb10.py create APP --id com.example.APP --name "Tên ứng dụng" rồi kiểm tra lại package riêng.
3. Giữ nguyên dữ liệu người dùng, ID, author và entry point khi sửa app. Không thay bản native bằng build-zalo-ui. Không sửa trực tiếp file trong build, dist, originals hoặc builds. Viết kiểm thử tái hiện lỗi trước khi sửa nếu có thể.

## Chặn lỗi khởi động

- Kiểm tra python3 bb10.py doctor và python3 bb10.py check APP. Nếu syntax_lint là false, tìm Qt5 qmllint hoặc cài qtdeclarative5-dev-tools rồi đặt BB10_QMLLINT trỏ tới binary. Qt5 chỉ kiểm tra cú pháp. Đối chiếu signal, property và import với header SDK BB10, nhất là handler mới. NavigationPane không có popTransitionStarted. Dùng topChanged khi phù hợp và giải phóng page ở popTransitionEnded.
- Với mọi QML dùng `Timer`, phải khai báo đúng `import QtQuick 1.0`. `bb10.py check` sẽ từ chối QML thiếu import này vì Cascades có thể báo `Timer is not a type` dù cú pháp vẫn hợp lệ.
- Các type không phải control hiển thị như `Timer`, `Invocation`, `SystemToast` phải đặt trong `attachedObjects` của `Page` hoặc `Sheet`, không đặt trực tiếp trong `Container` hay `ScrollView`. Cascades sẽ báo `cannot assign object to list` khi đặt sai danh sách con.
- Bảo đảm asset:///main.qml tạo được AbstractPane. Khai báo context property và đăng ký type trước createRootObject. Khi lỗi, hiển thị trang C++ độc lập và ghi file, dòng, cột từ document->errors(). Xem templates/cascades/src/main.cpp. Không ghi thông tin đăng nhập hoặc nội dung riêng tư.
- Đặt mốc startup trước và sau tạo Application, QML root, setScene, active cover và service. Tách khởi tạo nặng khỏi lần vẽ đầu. Nếu đứng sau setScene, kiểm tra cover và callback khởi động theo docs/zalo11-startup-vi.md. Nếu không có log, kiểm tra loader, ARM, thư viện, main, ELF entry, init/fini và unwind theo docs/troubleshooting.md.
- Duy trì linker script và kiểm tra của SDK. Không bỏ qua verify, check_native.py của app hoặc lỗi unresolved imports. Kiểm tra assets.index, file QML/JS đóng gói và tên phân biệt chữ hoa, chữ thường.

## Build và bàn giao

1. Chạy python3 bb10.py build APP với SDK ghim của repo. Chỉ dùng --image khi đã xác định đúng SDK thay thế. Nếu CMake báo sai thư mục cũ, di chuyển riêng thư mục sinh tự động apps/APP/build sang chỗ dự phòng trước khi build lại.
2. Dùng đường dẫn Archived chính lần chạy thành công. Chạy python3 bb10.py check APP --bar "ĐƯỜNG_DẪN_BAR" và python3 bb10.py test APP. Nếu test thất bại thì sửa và chạy lại. Kiểm tra build.json cùng thư mục. Không chọn theo thời gian mới nhất và không dùng lại dist cũ nếu lệnh lỗi.
3. Khi có thiết bị thử, giữ dữ liệu cũ, thử mở lạnh, kiểm tra màn hình đầu, điều hướng, thu nhỏ và mở lại, mất mạng và service. Nếu thiếu thiết bị, ghi rõ chưa kiểm chứng runtime. Báo app, package, version, đường dẫn, SHA-256, trạng thái ký và kết quả test. Chỉ phát hành OTA khi có yêu cầu. Làm theo docs/ota-vi.md và kiểm tra lại file tải về.
