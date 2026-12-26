# Chọn nguồn cho ứng dụng BlackBerry 10 native

Ưu tiên triển khai Gram nếu mục tiêu là Telegram. Nếu cần ra BAR hữu ích sớm, chọn SmartList10 cho công việc ngoại tuyến hoặc LocalSend cho chuyển tệp. Mỗi liên kết nguồn bên dưới cố định ở commit khảo sát.

## Mạng xã hội và liên lạc

### [iroham/bb10-gram](https://github.com/iroham/bb10-gram/tree/3ad101e3bd220a83c788cdc03a32f55c1b545fb8) · Ưu tiên SNS

MIT cho mã của Gram · [3ad101e3](https://github.com/iroham/bb10-gram/tree/3ad101e3bd220a83c788cdc03a32f55c1b545fb8)

Giao diện Cascades, dịch vụ service/gramd.cpp và scripts/td-build.sh. Theo tác giả, hỗ trợ nhóm, kênh, Hub, thoại và media. Cần TDLib cùng nhiều thư viện ngoài, API ID và hash riêng của ứng dụng. Hướng dẫn cài hiện yêu cầu thiết bị root. Thử build TDLib, đăng nhập và nhận một tin sau khi đóng UI trước khi làm giao diện, cuộc gọi hoặc OTA.

### [BBerryLife/Facebook10](https://github.com/BBerryLife/Facebook10/tree/f8372f83d9e196248311184a6bee74386f90bac6) · Đánh giá riêng

GPL-3.0 cho dự án · [f8372f83](https://github.com/BBerryLife/Facebook10/tree/f8372f83d9e196248311184a6bee74386f90bac6)

Có Feed, Groups, thông báo, tìm kiếm và trang bài viết. assets/main.qml gọi API cục bộ. bar-descriptor.xml đóng gói core/fbcore và core/fblogin. Có tools/fblogin/main.go nhưng chưa thấy mã nguồn tương ứng cho fbcore. Cần lấy đủ nguồn và kiểm tra quyền phân phối, khả năng đăng nhập và tương thích API trước khi phát hành.

### [shwstppr/cutepress](https://github.com/shwstppr/cutepress/tree/77169bd4bc30fcc27a7dd7344d7a8dcdb4b5aa3a) · Thử với WordPress

GPL-3.0 · [77169bd4](https://github.com/shwstppr/cutepress/tree/77169bd4bc30fcc27a7dd7344d7a8dcdb4b5aa3a)

Có cutepress.pro, trình soạn bài và quản lý blog. Mã cũ, cần xác minh TLS, xác thực và API với site thử. Nếu tích hợp mới, ưu tiên WordPress REST API. Chỉ thử đọc và lưu bản nháp trước.

### [michioxd/bbcord](https://github.com/michioxd/bbcord/tree/e0d5e2f1fe5f7416ecc19812355e8546f195399e) · Tạm hoãn

GPL-3.0 · [e0d5e2f1](https://github.com/michioxd/bbcord/tree/e0d5e2f1fe5f7416ecc19812355e8546f195399e)

Cascades cho Discord, có danh sách kênh, hội thoại và tin nhắn. Tác giả thông báo tạm dừng và cảnh báo về điều khoản Discord. Không khuyến nghị phát hành client tài khoản cá nhân.

### [zsavajji/phoenix-reddit](https://github.com/zsavajji/phoenix-reddit/tree/68b2459eb08d12c26db3d9e6aa77d1a48c21630b) · Tham khảo

Chưa xác định quyền phân phối lại · [68b2459e](https://github.com/zsavajji/phoenix-reddit/tree/68b2459eb08d12c26db3d9e6aa77d1a48c21630b)

Có UI và tiến trình phoenixd riêng. Đọc docs/protocol.md để tham khảo cách tách UI khỏi engine. Cần làm rõ giấy phép và quyền sử dụng Reddit API.

### [snekkers/Telegram-BB10](https://github.com/snekkers/Telegram-BB10/tree/b2b289dc4ac2fe11f69b6390b50eff1c2f5d3899) · Tham khảo

Chưa thấy giấy phép chung · [b2b289dc](https://github.com/snekkers/Telegram-BB10/tree/b2b289dc4ac2fe11f69b6390b50eff1c2f5d3899)

Có berrygram.pro và công cụ kiểm tra TDLib. Giấy phép thư viện jsmn trong engine không thay thế giấy phép ứng dụng. Ưu tiên Gram.

### [Dymyt-ry/bb10-whatsapp](https://github.com/Dymyt-ry/bb10-whatsapp/tree/f2a159c8bf4878ebfc046a1775bc62e8b4cf3984) · Không phải mã native BB10

MIT · [f2a159c8](https://github.com/Dymyt-ry/bb10-whatsapp/tree/f2a159c8bf4878ebfc046a1775bc62e8b4cf3984)

Cây mã android và backend. Muốn tạo BAR Cascades phải xây lại phần chạy trên máy, đồng thời kiểm tra chính sách WhatsApp và yêu cầu máy chủ.

## Công việc và tiện ích

### [BBerryLife/SmartList10](https://github.com/BBerryLife/SmartList10/tree/387196877bf45aa0470e25026b579fe7400784e5) · Dễ thử nhất

Apache-2.0 · [38719687](https://github.com/BBerryLife/SmartList10/tree/387196877bf45aa0470e25026b579fe7400784e5)

Danh sách công việc, nhóm và Active Frame. Có SmartList10.pro, assets/AppStorage.qml và assets/ModelManager.qml. Chuyển qmake sang quy trình SDK hiện có, thử CRUD, lưu sau khi đóng, đánh dấu từ Active Frame trên Passport. Có thể thêm nhắc hạn và nhập CSV.

### [ItsLaurelNotYanny/todoist_on_passport](https://github.com/ItsLaurelNotYanny/todoist_on_passport/tree/0e1b98c602cf0576285768e3125769f6395fac42) · Ưu tiên đồng bộ

MIT · [0e1b98c6](https://github.com/ItsLaurelNotYanny/todoist_on_passport/tree/0e1b98c602cf0576285768e3125769f6395fac42)

Đã có CMake, SQLite, hàng đợi thay đổi offline, Todoist Sync API v1 và phím tắt. Cần tài khoản Todoist và token cá nhân. Kiểm tra dependencies.lock.json, đồng bộ hai chiều và xung đột chỉnh sửa ngoại tuyến. Theo README, token được mã hóa nhưng dữ liệu công việc cục bộ chưa được mã hóa tương tự.

### [ItsLaurelNotYanny/localsend-bb10](https://github.com/ItsLaurelNotYanny/localsend-bb10/tree/534780568eb2d1bc608644edcdfaede07c6531ea) · Ưu tiên chuyển tệp

MIT · [53478056](https://github.com/ItsLaurelNotYanny/localsend-bb10/tree/534780568eb2d1bc608644edcdfaede07c6531ea)

C++03, Qt 4.8.5, Cascades và CMake. Giao thức LocalSend v2.2, gửi nhận trực tiếp trên LAN. Kiểm tra khám phá thiết bị và gửi hai chiều giữa Passport, Android và PC. Ưu tiên HTTPS và xác nhận từng lượt nhận.

### [adem-zengin/uNote](https://github.com/adem-zengin/uNote/tree/fffa2440cb55d3958b7efdf122bd47f885be3979) · Dễ thử

MIT · [fffa2440](https://github.com/adem-zengin/uNote/tree/fffa2440cb55d3958b7efdf122bd47f885be3979)

Ghi chú trong lúc xem video hoặc nghe audio. Đã có uNote.pro và giao diện Cascades. Có thể bổ sung ghi chú theo mốc thời gian và xuất Markdown. Kiểm tra codec và bố cục bàn phím Passport.

### [giannoccarol/bbxshare](https://github.com/giannoccarol/bbxshare/tree/b919f8d4f90d73fe53689f1c925ff732fda0efdd) · Thử nghiệm

GPL-3.0 · [b919f8d4](https://github.com/giannoccarol/bbxshare/tree/b919f8d4f90d73fe53689f1c925ff732fda0efdd)

Trao đổi tệp với Android Quick Share. Phụ thuộc workspace ngoài, cần kiểm tra tương thích hai chiều. LocalSend ít ràng buộc hơn nếu cài được trên cả hai thiết bị.

### [xenoid/mattermost-bb10](https://github.com/xenoid/mattermost-bb10/tree/4ae88ef3be298dff1cb31fd5492b4cf3a0ba23d6) · Tham khảo

README nói rõ chưa cấp phép phân phối · [4ae88ef3](https://github.com/xenoid/mattermost-bb10/tree/4ae88ef3be298dff1cb31fd5492b4cf3a0ba23d6)

C++ và Qt 4.8 cho chat doanh nghiệp, có Mattermost.pro và PARITY.md. Cần máy chủ Mattermost. Muốn phát hành lại thì xin phép hoặc tự viết theo API công khai.

### [vietsman/ntfy-bb10](https://github.com/vietsman/ntfy-bb10/tree/b84a3e9792c0dfd7a5155f40b55d17f2b0ef6719) · Tham khảo cho Teams10

Chưa thấy giấy phép chung · [b84a3e97](https://github.com/vietsman/ntfy-bb10/tree/b84a3e9792c0dfd7a5155f40b55d17f2b0ef6719)

UI và dịch vụ nền dùng chung SQLite, kết nối luồng theo chủ đề, tự kết nối lại. Xem mô hình vòng đời của NtfyService. Đây không phải nguồn nhận tin Teams và không khắc phục được giới hạn quyền hệ điều hành.

## Hướng tự viết bằng API

### [bluesky-social/social-app](https://github.com/bluesky-social/social-app/tree/fa533fe869ae9534652a52260b70d0f2cb867262) · Bluesky

MIT · [fa533fe8](https://github.com/bluesky-social/social-app/tree/fa533fe869ae9534652a52260b70d0f2cb867262)

Mã TypeScript cho web và di động. Tự viết giao diện Cascades, bắt đầu bằng đọc bài công khai theo tài khoản. [Tài liệu getAuthorFeed](https://docs.bsky.app/docs/api/app-bsky-feed-get-author-feed).

### [mattn/go-mastodon](https://github.com/mattn/go-mastodon/tree/65c27b5f38b0cbfc1c01e05e83ce56d761f218fb) · Mastodon

MIT · [65c27b5f](https://github.com/mattn/go-mastodon/tree/65c27b5f38b0cbfc1c01e05e83ce56d761f218fb)

Client Go để tham khảo cấu trúc dữ liệu. Viết C++ theo [API timeline](https://docs.joinmastodon.org/methods/timelines/). Khả năng đọc công khai tùy máy chủ.

### [HackerNews/API](https://github.com/HackerNews/API/tree/8a0528f538bca407c2ceeeefc9bee48bdb99c1c8) · Hacker News

MIT cho tài liệu và mẫu · [8a0528f5](https://github.com/HackerNews/API/tree/8a0528f538bca407c2ceeeefc9bee48bdb99c1c8)

Danh sách bài, nội dung và bình luận dạng JSON. Phù hợp thử ứng dụng đọc tin ít phụ thuộc. Không phải client viết sẵn.

## Phạm vi kiểm tra

Đã xem cây tệp, tài liệu và thông tin giấy phép trên GitHub. Tệp assets/main.qml của Gram, Facebook10, cutepress, BBCord, SmartList10, Todoist, LocalSend và uNote qua kiểm tra cú pháp bằng qmllint. Chưa biên dịch, cài BAR hoặc xác thực tài khoản trên máy thật. Proxy trả 403 khi thử kết nối đến Bluesky, Mastodon và Hacker News nên chưa xác nhận API từ môi trường này.

Nếu nhập mã nguồn, lưu riêng bản gốc và SHA, kiểm tra giấy phép mã, tài sản và thư viện. Giữ thông báo bản quyền, LICENSE và NOTICE liên quan. Với GPL cần đáp ứng nghĩa vụ cung cấp mã nguồn tương ứng. Dùng định danh gói và kênh OTA riêng cho bản tùy biến để tránh ghi đè ứng dụng gốc.
