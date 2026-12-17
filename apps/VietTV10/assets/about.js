// Ngôn ngữ thuần cho phần giới thiệu: dễ nói hơn là nhúng thẳng vào QML.

var AUTHOR = "Cloud (ChungTD)"
var EMAIL = "chungtd.natv@gmail.com"
var VERSION = "1.0.0"

// PIN nhận diện BlackBerry (BBM): dùng để tìm và kết bạn, không phải mật khẩu.
var PIN = "2C21B67C"

// Các đoạn của mục "Giới thiệu". Chỉ giữ câu đầu: phần giới thiệu để đọc nhanh, không liệt kê
// lại từng nút (bảng điều khiển đã tự nói).
var INTRO = [
    "VietTV 10 là trình xem truyền hình trực tuyến cho BlackBerry 10: các đài quốc gia (VTV), "
        + "đài địa phương (HTV, THVL, Cần Thơ, Đồng Nai…), kênh tin tức – thời sự và giải trí – phim "
        + "được gom vào một danh sách duy nhất, có logo từng kênh."
]

// Một câu để dán sang chỗ khác khi chia sẻ ứng dụng.
function shareText() {
    return "VietTV 10 (" + VERSION + ") - xem truyền hình Việt Nam trên BlackBerry 10: VTV, các đài "
        + "địa phương, tin tức và giải trí trong một danh sách; kênh yêu thích và chế độ "
        + "xem phủ đầy/tỉ lệ chuẩn.\nTác giả: " + AUTHOR + " - " + EMAIL + " - BBM PIN: " + PIN
}

// PIN BBM: "2C21B67C" -> "2C21 B67C" cho dễ đọc và dễ đọc lại qua điện thoại.
function prettyPin(pin) {
    var s = String(pin).replace(/[^0-9A-Za-z]/g, "").toUpperCase()
    if (s.length !== 8) return s
    return s.slice(0, 4) + " " + s.slice(4)
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { AUTHOR: AUTHOR, EMAIL: EMAIL, VERSION: VERSION, PIN: PIN, INTRO: INTRO,
        shareText: shareText, prettyPin: prettyPin }
}
