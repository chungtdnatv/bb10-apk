# Lỗi QML của VietTV10 đã gặp

## 1. `main.qml:50:5 cannot assign multiple values to a singular property`
- **Nguyên nhân:** `Connections { target: tv; ... }` được đặt trực tiếp làm con của `Page`. `Page.content` chỉ nhận một control, nên khi `Container` cũng được gán vào đó thì QML báo lỗi và giao diện không tải.
- **Cách sửa:** đưa `Connections` vào `attachedObjects: [ ... ]`.
- **Quy tắc:** phần tử không hiển thị (`Connections`, `ComponentDefinition`, `LayoutUpdateHandler`, `SystemDialog`, `Sheet`, ...) phải nằm trong `attachedObjects: [ ... ]` hoặc một danh sách tương đương, không được là con trực tiếp của `Page`/`Container`.
- **Phát hiện:** `tests/check_qml_handlers.py` (chạy trong `bb10.json`, không cần SDK) báo lỗi này.

## 2. `onLayoutFrameChanged` không tồn tại trên `Page`
- **Nguyên nhân:** `Page` không có signal `layoutFrameChanged`. Signal này thuộc `LayoutUpdateHandler`, phải gắn vào một control.
- **Cách sửa:** dùng `LayoutUpdateHandler` đặt trong `attachedObjects` (`pageProbe`), và `fitFrame()` tự tính khung hình.

## 3. `onVisibleChannelsChanged` không có trong `ChannelBrowser.qml`
- **Nguyên nhân:** tên signal sai, đúng là `onChannelsChanged`.
- **Cách sửa:** đổi tên handler; `tests/check_qml_handlers.py` kiểm tra handler gắn với object đích.

## 4. `main.qml:132:33 cannot assign to non-existent property "background"`
- **Nguyên nhân:** `Label` không có thuộc tính `background`. Chỉ `Container` có (xem `bb/cascades/controls/container.h`). Lần sửa trước đã bỏ sót lỗi này vì kiểm tra cũ chỉ so với danh sách tự viết.
- **Cách sửa:** đổi `topBar`/`bottomBar` thành `Container` (chúng chỉ dùng `preferredHeight`).
- **Quy tắc:** mọi thuộc tính gán trong QML phải có trong header SDK của đúng kiểu, kể cả thuộc tính kế thừa từ lớp cha. Không tự liệt kê tên thuộc tính bằng tay.
- **Phát hiện:** `tests/check_qml_sdk.py` (trong image SDK) đọc `class ... : public ...` và `Q_PROPERTY(...)` từ header, rồi báo mọi thuộc tính không tồn tại trên kiểu đó.

## 5. App chỉ hiện "Đang nạp danh sách kênh…" và không đổi
- **Nguyên nhân:** `onCreationCompleted` của `Page` gọi `fitFrame()` trước `tv.initialize()`. Nếu `fitFrame()` ném lỗi JS (đọc `layoutFrame` khi chưa sẵn sàng), các dòng sau không chạy, nên `initialize()` không bao giờ được gọi và trạng thái giữ nguyên "Đang nạp danh sách kênh…" (chuỗi khởi tạo trong `TvController`).
- **Cách sửa:** gọi `tv.setChannels`, `tv.initialize()`, `updateGuide()` trước, `fitFrame()` sau; `fitFrame()` thoát sớm khi `layoutFrame` chưa có.
- **Quy tắc:** logic không liên quan đến khởi động (đo layout, trang trí) không được đứng trước việc khởi tạo dữ liệu trong handler.

## 6. Có tiếng, không có hình; app tự tắt sau 30–60 giây
- **Nguyên nhân:** lệnh phát được gọi ngay khi mở app, lúc `ForeignWindowControl` chưa hiển thị nên `windowGroup` còn rỗng. Lệnh phát dùng group của cửa sổ chính (sai), nên video không vào đúng cửa sổ.
- **Cách sửa:** `playChannel(id)` chỉ đặt cờ chờ; `startVideo(windowGroup)` chạy khi `onWindowGroupChanged` có group thật (và khi `play()`), như app tham chiếu `TVB10`.
- **Quy tắc:** không lấy group/ID của cửa sổ khác để gắn video; đợi control thực sự có `windowGroup`.

## 7. Lịch phát sóng chỉ hiện URL (tính năng Lịch đã gỡ bỏ)
- **Nguyên nhân (nghi ngờ, chưa xác minh trên máy):** `ProgramGuide` có container ngoài không khai báo layout, nên các nhãn và danh sách có thể chồng lên nhau. Nguyên nhân dữ liệu (tải vtv.vn/epg.pw hoặc phân tích) chưa loại trừ.
- **Cách sửa:** khai báo `StackLayout` TopToBottom cho container ngoài.
- **Quy tắc:** mọi `Container` chứa nhiều phần tử theo chiều dọc phải khai báo layout rõ ràng.

## 8. Có tiếng, không có hình; danh sách kênh/cài đặt không hiện; app tự tắt
- **Nguyên nhân (theo mã và app tham chiếu):**
  - `ForeignWindowControl` (cửa sổ video) là cửa sổ native vẽ **đè lên** nội dung Cascades, nên khi mở sheet (danh sách kênh, yêu thích, lịch, cài đặt) video che mất sheet. Tham chiếu ẩn video khi không ở trang phát.
  - `Application.onInvisible: tv.stop()` dừng luồng ngay sau khi phát (hiện "Đã dừng <kênh>"); tham chiếu không có handler này.
- **Cách sửa:** `videoSurface.visible` = đang phát và không có sheet mở (`root.sheetOpen`); bỏ `onInvisible`; `startSource()` đặt video output trước, rồi cửa sổ, rồi nguồn; đổi `windowGroup` vẫn được áp dụng khi đang phát.
- **Quy tắc:** mọi sheet/popup phải ẩn video; không dừng phát khi `invisible`, chỉ khi `thumbnail`.
- **Trạng thái:** chưa kiểm chứng trên máy (không có thiết bị). Cần người dùng thử lại.

## Cách kiểm tra trước khi build
- `python tests/check_qml_handlers.py` (chạy trong thư mục `apps/VietTV10`)
- Trong image SDK (`ghcr.io/zsavajji/bb10-cxx20`) chạy `python3 tests/check_qml_sdk.py` (thuộc tính, theo header SDK) và `python3 tests/check_qml_handlers.py` (signal handler); trên host `check_qml_handlers.py` chỉ kiểm tra cấu trúc.
- `node --test tests/ui.test.cjs`
