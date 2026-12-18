# Teams10 1.1.2.24 — native BB10 Microsoft 365 chat

## Hub avatars and previews (1.1.2.24)

Hub uses an 81px sender portrait or member collage with a content-specific PNG name. Shared storage and UDS access are required for dynamic icons. A late photo updates an existing unread item silently. While idle in Chat or Mentions, prefetch the calendar and ten messages each for the ten most recent chats, one request at a time. Opening another chat fetches its own first page. Previews do not clear unread state.

## Session recovery and live chat (1.1.2.23)

After an interrupted exit, Teams10 validates the saved session and retries temporary failures with backoff. The foreground conversation polls every four seconds and can show the latest text from the chat list while history loads. The headless service checks periodically while BB10 allows it to run.

## Navigation performance (1.1.2.22)

Chat and Directory keep separate list models. The UI batches initial rows, applies row changes, and defers hidden list updates until return. Search waits 160 ms after typing. A blank chat page is prepared after 850 ms on Chat or Directory. The 365 tab reuses results for up to a minute between automatic refreshes. Manual refresh is still available.

Host tests cover 200 synthetic chats, 500 message rows and repeated tab changes. These count operations only. Device latency and memory use need validation on BB10.

## Microsoft 365 and personal mentions (1.1.2.21)

See the [Vietnamese guide](../../docs/teams10-21-vi.md) for scan limits, read status, Graph features and OneDrive sharing. Live tenant and device testing is pending.

## Chat and Hub (1.1.2.19)

This build includes both planned chat and UI milestones. See the
[Vietnamese feature guide, shared thumbnail storage and device checks](../../docs/teams10-19-vi.md).
Message actions and filters operate locally. Pinned conversations, saved
message snapshots, drafts and appearance settings are scoped to the account.
The Hub receives contact thumbnails or a generated group mosaic when available.

## Experimental Linux call bridge (1.1.2.17)

See [setup, privacy and limitations](../../docs/teams10-linux-vi.md). The computer runs Teams. BB10 supplies audio and optional video.


## Inline chat images (1.1.2.15)

Teams inline ASM images now appear inside incoming/outgoing message bubbles,
alongside their text captions. Up to four image references per message are
recognized in HTML and legacy Picture URIObject content; emoji keep their text.
The latest 20 messages load automatically (bounded queue, two outstanding image
jobs); older images and failures have an explicit load/retry action. Auth uses a
separate, memory-only Skype media token obtained from the existing Microsoft
session. Only supported HTTPS Teams ASM image endpoints receive the media cookie;
redirects are not followed. API/chat requests take priority over queued images.

Private, account-scoped PNG previews preserve aspect ratio and are removed on
logout. Downloads are bounded to 8 MiB, input dimensions to 4096 per side / 12 MP,
and previews to 1280 per side. The disk cache is bounded by count and size. PNG,
JPEG and the first GIF frame are supported; WebP and inline file
attachments are unsupported. Version 1.1.2.21 shares uploads via OneDrive links. Full-screen viewing was added in 1.1.2.19.
Host tests, QML syntax checks and the native ARM build pass; authenticated image
loading and rendering still require device validation. See
[Vietnamese release/device checks](../../docs/teams10-chat-images-vi.md).

Independent, unofficial Cascades client for work/school accounts. No WebView,
password input or own Entra App Registration. Device-code/native interoperability
follows purple-teams and squads-app with the upstream public Teams client ID.
Microsoft/tenant policies still apply. A user confirmed successful login on
Passport with 1.0.0.4; the new features below require another device test.

## Post-login crash repair (1.1.1.6)

The user reported 1.1.0.5 exiting after login/loading the chat list. Exact crash
site is not yet confirmed by a device log. Native QPainter/font initialization
in avatar rendering and eager Hub startup were new execution paths at that stage.
This build removes **all direct QPainter/QFont/TextDocument calls** (also checked
against actual ARM imports). Placeholder circles are packaged PNGs with ordinary
Cascades Label initials; opt-in photo masking uses a pixel loop without a painter.

Avatar downloads and background/Hub are enabled by default, including upgrades;
there are no Profile switches for them. A crash flag still pauses auto-restore
for explicit login, but no longer disables those integrations. Boot service
startup does not consume the UI crash flag. Creator credit is in About.

## Top chat navigation and OTA (1.1.2.12)

The back button is in the top title bar; the bottom action bar is hidden while
the composer remains. OTA's explicit Download and install action chains the
verified download to submission, then exits via Application.quit so the firmware
can replace this app. The next UI launch compares the running version with the
saved request. Submission alone is never called completed installation.

## Directory and Hub update (1.1.2.12)

Contacts lists unique recipients and groups from existing conversations, sorted
by name and without message previews/timestamps. It does not fetch an entire
organization address book or create new chats. Session/login diagnostic UI has
been removed; background service and Hub remain enabled because notifications
use them. Creator: Chung, chungtd.natv@gmail.com.

Hub read state changes only after a successful foreground message page; a stale
page cannot clear a newer notification. Full item metadata is retained when
setting read, and standard-notification fallback keys are persisted for cleanup.
Invokes can open a chat missing from the current list and wait across login or
page transitions. Phone-level banners, Hub taps and read badges need Passport
validation; host tests and native builds do not emulate Hub.

## UI / OTA update (1.1.2.7)

Code-login-only landing page; diagnostics/OTA remain available by holding the
header. Chat refresh/history buttons are removed: foreground refresh stays native,
older pages load at the top while scrolling. Rows are explicitly viewport-wide,
with outgoing/incoming docking right/left and normalized sender MRIs. Numeric
DD/MM/YYYY HH:mm formatting replaces Date.toLocaleString(), which may render the
locale placeholder `%#c` on BB10. Literal percent content is preserved.

Shared capsule navigation fills available width, reserves 16du and fixes icon
minimum size. RoundPlate keeps circular end-cap aspect ratios while stretching
the center only; Zalo uses the same components. Profile has an explicit OTA sheet:
verified HTTPS download, size/SHA256 and restricted on-device PPS self-update
where firmware already permits it. No silent install, firmware modification or
remote executable QML. See [OTA](../../docs/ota-vi.md),
[UI notes](../../docs/ui-ota-release-vi.md), [shared source](../../shared/README.md).
PPS/device rendering has not been tested on hardware in this release.

## Current features

- Device-code login on another phone/PC; organizations authority selected automatically in the UI. Separate resource
  tokens for CSA/IC3 and spaces, refresh rotation, regional allowlisted endpoints.
- **Remember session:** an encrypted app-private refresh credential is renewed on
  reopening, without requesting another device code unless Microsoft revokes it.
  Restored tokens are checked against the service before any cached chat is shown.
- **Names/photos:** normalized organization/consumer MRIs, batched short/federated/
  consumer profile lookup; authenticated profile-picture download and circular
  cache. Directory/photo denials leave a readable fallback/colored monogram.
  When photo downloads are explicitly enabled, first 24 chat photos and participants in the opened history are requested;
  history names can also improve otherwise unnamed chats. Chatting with personal
  contacts is distinct from signing in with a personal account (unsupported).
- **Text:** HTML5 references, numeric Unicode, Teams emoji/image alt text, literal
  percent strings; no blanket URL-decoding or guessing of arbitrary mojibake.
- **UI:** dark blue/cyan design, round avatars, incoming/outgoing message bubbles,
  shorter rounded bottom bar, search and Tin nhắn / Danh bạ / Profile. Contacts
  are people from existing 1:1 chats, not a full company directory/new-chat picker.
- Existing chat history/older windows, text send, duplicate-tap guard and preserved
  failed drafts. Uncertain send timeout/429/403 never automatically repeats a POST.
- **Hub:** own UDS account, per-chat latest item, tap-to-open and local read state;
  standard Hub notifications if UDS registration is denied/unavailable. Dedup
  watermarks are shared by UI/service; first discovery and own messages don't
  produce a historical notification flood.
- **Background:** a separately packaged native `Teams10Service`, started after
  login and on OS STARTED/UPDATED events, polls latest chat summaries about every
  30 seconds after the UI exits. No QtScript/QML/TextDocument is used by the
  service. A process lease gives the UI exclusive token ownership while open;
  a native QTimer refreshes the UI while minimized if background reception is on.
  Profile can disable background reception. Service status/heartbeat and errors
  are recorded in internal logs. This is polling, **not instant push** or Trouter.

## Session and data storage

`SessionStore` stores only refresh credentials + public account metadata in
`data/teams10-session.enc`: AES-256-CBC encrypt-then-HMAC-SHA256, fresh IV, atomic
replace and mode 0600. Its random 64-byte key is in a separate mode-0600 sandbox
file. This is software protection within the app sandbox, **not a hardware key
store**; root/device-backup access to both files can recover the credential.
Access tokens stay in RAM. No credentials are saved in QSettings/SQLite/logs.

UI and service use the same nonblocking fcntl lease for refresh rotation and
notification state; a separate service singleton lease prevents duplicate
processes. On reopening during a network poll, the UI displays the handoff wait
and retries. Temporary network failure retains the saved session; a revoked
refresh grant requires sign-in again. Logout removes the saved credential, Hub
rows, avatar files and local cache. Cache SQLite itself is not encrypted by this
application; logout deletion is not a forensic secure erase. Static event logs
are bounded and never contain codes/tokens/message bodies.

## Install/build

[Vietnamese installation and device checks](../../docs/teams10-setup-vi.md).
The BAR has its own package ID and two native entry points; it does not replace
Zalo or Telega. Keep both entry points when repackaging.

```sh
python3 bb10.py build Teams10
python3 bb10.py test Teams10
python3 bb10.py verify dist/Teams10-unsigned.bar
```

Build: pinned Docker BB10 SDK. Host tests: Python, Node >=18, C++ compiler,
SQLite and OpenSSL development headers/libraries. Tests run the actual shipped
JS, actual QML login handler bodies with a modeled QVariant boundary, actual
C++ crypto/lease/preview/notification policies, and actual BAR/CA contents. The
native build checks SDK imports, ARM unwind/entry metadata and both entry points.
These are not a QNX emulator or an authenticated end-to-end test of this release.

## Practical limits

Hub UDS and continuous headless operation use restricted BB10 permissions. Merely
listing them in the BAR does not grant them: the device/installer must allow
`_sys_access_pim_unified`, `_sys_run_headless`, `_sys_headless_nostop`, normal
notification and background permissions. Standard notifications are a Hub
fallback, not a substitute for denied headless execution. OS force-stop, reboot
startup denial, missing Internet, throttling and tenant policy can delay/stop
reception. Polling checks the latest summary per conversation, not every
intermediate event, and does not download all history while closed. Hardware
validation must include closing the UI and sending a message from another device.

No in-app audio or video calls, channels, new-chat creation, media upload, read receipts, rich cards,
Trouter realtime push or sovereign clouds. Up to 500 messages cached per chat;
text send <=6,000 UTF-16 units and <=24,000 JSON UTF8 bytes. Old edits/deletions
outside fetched windows aren't guaranteed to update. Internal endpoints may change.
Avatar/privacy restrictions and unavailable consumer profiles can leave monograms.
`%#c` by itself is not a valid HTML reference; it is preserved as literal content.

## UI reference and licensing

The user-supplied Telega BAR was inspected/extracted locally. Its QML depends on
`bb.shared` native rounded widgets and TDLib-specific objects. Teams10 recreates
the layout concepts with its own Cascades components/paint assets; no Telega
binary, TDLib, branded icons or extracted QML is shipped. See the
[inspection report](../../references/bbtelega-ui/README.md).

Combined app: GPL-3.0-or-later due to purple-teams protocol/auth adaptation.
[pinned protocol sources](../../references/teams-native/README.md). Original
MIT toolkit and squads-app notices retained; Python html.entities reference
names retain the PSF notice. Mozilla CA store from certifi 2026.10.19 is MPL2.0.
SDK Qt/curl/OpenSSL/SQLite/UDS are system dependencies. Historical Graph-only
controller/tests in `compat/` are not shipped or executed by the app.

## Direct call links (development)

In a one-to-one chat choose voice or video, verify the recipient's work/school
UPN, then generate a QR code or copy the link. Scan with a supported phone
signed into Teams as the caller. Confirm the recipient and mode there.
The QR encoder runs offline. Clipboard contents remain accessible after logout.
See [BB10 call options and device checks](../../docs/teams10-calls-vi.md).

## OTA (1.1.2.16)

The UI checks the Teams10 feed once six seconds after launch. The login screen
and Profile allow manual checks. The chat list offers an update when the feed
advertises a newer version. Downloads and installation require user action.
On devices without installer permissions, download the BAR and sideload it.

For the next release, increment the descriptor buildId and BuildVersion.hpp
fallback, update the expected package version in tests/test_package.py, and
build both binaries. Follow [OTA publication](../../docs/ota-vi.md) to generate
updates/Teams10.json from the versioned BAR. Publish both files together on
bb10-bar-toolkit. The updater cannot see a release on a local branch.

### 1.1.2.25

Tin trả lời hiển thị khung trích dẫn với tên, avatar và nội dung gốc. Có thể hủy trích dẫn khi soạn. Nếu ảnh gốc quá lớn hoặc không giải mã được, ứng dụng thử tải ảnh thu nhỏ một lần. Tin có nhiều tệp cho phép chọn từng liên kết Office/PDF để mở bằng trình duyệt, sao chép hoặc yêu cầu tải xuống trên SharePoint và OneDrive. Việc đọc tệp phụ thuộc vào quyền truy cập và trình duyệt BB10.

### 1.1.2.26

Nhắc tôi gom các lượt tag đã đồng bộ từ chat và kênh vào cùng danh sách, giữ tối đa 200 mục. Trong Microsoft 365, mục Lịch có chế độ ngày, tuần và tháng theo giờ thiết bị. Ô có lịch hiển thị số sự kiện. Chạm ô để xem chi tiết ngày. Lịch lấy một trang Graph mỗi lần, tối đa 100 mục cho ngày và 1.000 mục cho tuần hoặc tháng.

### 1.1.2.27

Chat hiển thị bảng HTML và Markdown theo hàng và cột, cuộn ngang khi bảng rộng. Giới hạn 120 ô dạng lưới mỗi tin để giảm bộ nhớ trên BB10. Các bảng vượt giới hạn hiển thị dạng văn bản có dấu phân cột. Workflows hỗ trợ đọc văn bản, FactSet và bảng từ Adaptive Card, MessageCard và thẻ Swift. Không thực thi hành động hoặc gửi biểu mẫu. Tin cũ cần tải lại từ Teams để có định dạng mới.

### 1.1.2.28

Khi đóng bình thường, UI nhả khóa phiên và gọi dịch vụ nền. Dịch vụ tái sử dụng quyền truy cập còn hạn trong RAM, nhả khóa khi chờ phản hồi danh sách và kiểm tra lại phiên trước khi đăng Hub. Sau lần đồng bộ thành công, lần kế tiếp được lên lịch sau 20 giây. Khi mở lại, kiểm tra vùng đã lưu trước và ưu tiên lịch sử chat. Mục Tài khoản hiển thị thời điểm đồng bộ nền gần nhất. BB10 cần cấp quyền headless liên tục. Buộc dừng hoặc thu hồi quyền có thể làm gián đoạn thông báo.
