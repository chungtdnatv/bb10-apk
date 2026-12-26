# Anki10 1.0.0.5 · BlackBerry 10

C++98, Qt 4 Cascades, SQLite. App ID com.bb10toolkit.Anki10. Mở **+ Thẻ** để tạo bộ và nhập hai mặt hoặc chọn **Nhập APKG**. Chạm bộ để học. Space lật thẻ và chấm Tốt, 1–4 chấm Lại/Khó/Tốt/Dễ, E sửa và U hoàn tác lượt chấm gần nhất trong phiên. Mỗi phiên có tối đa 10 lượt, ưu tiên thẻ đến hạn. Bộ lọc Anh và Nhật dựa vào tiền tố tên bộ.

- Nhập trên luồng nền. Dùng bản xuất APKG tương thích Anki cũ (collection.anki2 hoặc collection.anki21 có col.decks và notes.flds). Không đọc collection.anki21b. Tối đa 100.000 thẻ, database 128 MiB, media 16 MiB/tệp và 256 MiB giải nén tổng cộng.
- Học mới từ ngày nhập. Hai trường đầu, thẻ đảo có ord=1, Cloze đơn giản ở trường đầu. Không thực thi JS/CSS hay template tùy biến. Hỗ trợ b/i/u, xuống dòng, ảnh và âm thanh đầu tiên mỗi mặt. Khả năng giải mã tùy BB10.
- Nhập lại bỏ qua GUID + ord trùng, không cập nhật nội dung đã có. Tìm tối đa 100 thẻ. Thống kê tối đa 90 ngày có hoạt động.
- Lịch ôn cục bộ dựa trên công thức FSRS tham khảo, bước ngắn 1 và 10 phút, hoặc hệ số đơn giản. Không bảo đảm lịch giống Anki Desktop. Không đồng bộ AnkiWeb. Cài đặt cho phép sao lưu SQLite không kèm media vào Downloads. File chứa dữ liệu cá nhân, không phải APKG.
- OTA dùng shared/ota và cần manifest đã phát hành. Bản unsigned cần sideload phù hợp với thiết bị.

Chạy từ thư mục có bb10.py. Kiểm thử host dùng Qt5 Core headers (qtbase5-dev hoặc ANKI_QT_INCLUDE), g++, libsqlite3-dev và zlib1g-dev.

    python3 bb10.py check Anki10
    python3 bb10.py build Anki10
    python3 bb10.py test Anki10

Tham khảo [ankidroid-bb10](https://github.com/warumpas-ops/ankidroid-bb10/tree/3cd79e1d0770e93aa755e2c8ba4b0c4e00c50b3e) (README ghi MIT) về hành vi và tham số FSRS. Không đóng gói APK hoặc dữ liệu của repo trên. MiniZip từ [zlib 1.3.1](https://github.com/madler/zlib/tree/v1.3.1/contrib/minizip), bản quyền và điều kiện trong src/minizip. OTA và template từ bb10-apk.

## Bộ thẻ mặc định

Anki10 1.0.0.2 thêm 230 thẻ Anh và 438 thẻ Nhật trong lần mở danh sách đầu tiên. Nội dung và giấy phép trong assets/DeckSources.txt, Unicode-LICENSE.txt và Kana-LICENSE.txt. Dùng python3 scripts/decks.py để tạo lại starter.tsv từ data. Với genanki, thêm --apkg DIR để xuất hai gói. Phân phối kèm thông tin nguồn và giấy phép. Mã thẻ dùng chung giữa hai định dạng để bảo toàn tiến độ khi nhập lại. Không thay thế study.db trên thiết bị bằng bản mẫu.

## Luyện tập ngoại tuyến

Chạm Luyện tập rồi chọn bộ. Trắc nghiệm và Gõ đáp án dùng tối đa 10 câu từ mẫu 40 thẻ ngẫu nhiên. Chỉ lấy hai mặt có chữ (mỗi mặt tối đa 160 ký tự sau khi bỏ định dạng, 1024 ký tự nguồn). Bỏ câu trùng có đáp án mâu thuẫn trong mẫu. Có thể đảo chiều, làm lại câu sai ngay trong phiên. Không ghi điểm vào lịch ôn. Gõ một dòng trong đáp án nhiều dòng, không phân biệt hoa thường, vẫn phân biệt dấu.
