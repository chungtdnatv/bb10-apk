import bb.cascades 1.4

Page {
    attachedObjects: [ UpdateSheet { id: updates } ]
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
