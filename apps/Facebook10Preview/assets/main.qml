import bb.cascades 1.4
import QtQuick 1.0

Page {
    property string pairingRelay: "https://REPLACE_WITH_YOUR_VERCEL_DOMAIN"
    attachedObjects: [
        UpdateSheet { id: updates },
        Timer { id: pairTimer; interval: 5000; running: browserBridge.pairingCode.length > 0; repeat: true; onTriggered: browserBridge.pollPairing() }
    ]
    titleBar: TitleBar { title: "Facebook10 Preview" }
    ScrollView {
        Container {
            leftPadding: 32
            rightPadding: 32
            topPadding: 32
            bottomPadding: 32
            Label {
                text: "Đăng nhập trên trình duyệt"
                textStyle.base: SystemDefaults.TextStyles.TitleText
                multiline: true
            }
            Label {
                multiline: true
                text: "Phiên đăng nhập chỉ nằm trong trình duyệt. Bản thử chưa hỗ trợ bảng tin trong ứng dụng."
            }
            Label {
                multiline: true
                text: "Kiểm tra địa chỉ https://www.facebook.com/ trước khi đăng nhập. Dừng lại nếu có cảnh báo chứng chỉ."
            }
            Button {
                horizontalAlignment: HorizontalAlignment.Fill
                text: "Mở Facebook"
                onClicked: {
                    errorLabel.visible = false
                    browserBridge.openFacebook()
                }
            }
            Divider {}
            Label { text: "Ghép nối bằng điện thoại"; textStyle.base: SystemDefaults.TextStyles.HeadingTextStyle; multiline: true }
            Label { text: "Mở Facebook trên điện thoại đã đăng nhập, rồi xác nhận tại liên kết ghép nối. Không truyền cookie hoặc mật khẩu. Relay phải được triển khai trước."; multiline: true }
            Button {
                text: "Tạo mã ghép nối"
                enabled: !browserBridge.pairingBusy
                onClicked: browserBridge.startPairing(pairingRelay)
            }
            Label { text: browserBridge.pairingCode.length > 0 ? "Mã: " + browserBridge.pairingCode : ""; textStyle.base: SystemDefaults.TextStyles.TitleText; multiline: true }
            Label { text: browserBridge.pairingUrl; multiline: true; textFormat: TextFormat.Plain }
            Label { text: browserBridge.pairingStatus; multiline: true }
            Button { text: "Kiểm tra xác nhận"; enabled: browserBridge.pairingCode.length > 0 && !browserBridge.pairingBusy; onClicked: browserBridge.pollPairing() }
            Label {
                id: errorLabel
                visible: false
                multiline: true
                text: "Không mở được trình duyệt hệ thống."
            }
            Divider {}
            Button { text: "Cập nhật OTA · " + ota.currentVersion; onClicked: updates.open() }
            Label {
                multiline: true
                text: "Để đăng xuất, mở menu Facebook trong trình duyệt. Đóng ứng dụng không kết thúc phiên."
            }
            Label {
                multiline: true
                text: "Facebook10 · BBerryLife\nBản thử · Cloud (ChungTD)\nchungtd.natv@gmail.com · PIN 2C21B67C"
                textStyle.base: SystemDefaults.TextStyles.SmallText
            }
        }
    }
    onCreationCompleted: {
        browserBridge.browserFailed.connect(function() { errorLabel.visible = true })
    }
}
