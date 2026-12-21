import bb.cascades 1.4
import QtQuick 1.0

Page {
    id: page
    property int currentTab: 0
    property bool connected: false
    titleBar: TitleBar { title: "Threads10" }
    actions: [ ActionItem { title: "Giới thiệu"; onTriggered: aboutSheet.open() } ]
    attachedObjects: [
        SystemToast { id: toast },
        Sheet {
            id: aboutSheet
            Page {
                titleBar: TitleBar { title: "Giới thiệu"; dismissAction: ActionItem { title: "Đóng"; onTriggered: aboutSheet.close() } }
                Container {
                    leftPadding: ui.du(2); rightPadding: ui.du(2); topPadding: ui.du(2)
                    Label { text: "Threads10"; textStyle.fontSize: FontSize.XXLarge; textStyle.fontWeight: FontWeight.Bold }
                    Label { text: "Ứng dụng Threads native cho BlackBerry 10\nPhát triển bởi Cloud (ChungTD)"; multiline: true }
                    Label { text: "MVP dùng Threads API chính thức qua HTTPS relay. Không lưu App Secret trên thiết bị."; multiline: true }
                }
            }
        }
    ]
    Container {
        horizontalAlignment: HorizontalAlignment.Fill
        verticalAlignment: VerticalAlignment.Fill
        topPadding: ui.du(2); leftPadding: ui.du(3); rightPadding: ui.du(3)
        Label { text: currentTab === 0 ? "Bảng tin" : (currentTab === 1 ? "Tìm kiếm" : "Hồ sơ"); textStyle.fontSize: FontSize.XXLarge; textStyle.fontWeight: FontWeight.Bold }
        Container {
            visible: currentTab === 0
            Label { text: connected ? "Đã kết nối relay" : "Chưa kết nối relay" }
            Button { text: connected ? "Làm mới" : "Đăng nhập bằng Threads"; onClicked: { connected = true; toast.body = "MVP cần cấu hình Meta App ID và relay URL"; toast.show() } }
            Label { text: "Threads10 MVP sẵn sàng. Bảng tin thật sẽ tải qua relay ở bản kế tiếp."; multiline: true }
        }
        Container {
            visible: currentTab === 1
            TextField { hintText: "Tìm người dùng hoặc bài viết" }
            Label { text: "Tìm kiếm sẽ gọi relay ở bản tiếp theo."; multiline: true }
        }
        Container {
            visible: currentTab === 2
            Label { text: connected ? "Phiên Threads đang hoạt động" : "Chưa đăng nhập" }
            Button { text: "Cấu hình relay"; onClicked: { toast.body = "Đặt relay URL trong cấu hình ứng dụng"; toast.show() } }
        }
        Container {
            layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
            Button { text: "Bảng tin"; onClicked: currentTab = 0 }
            Button { text: "Tìm kiếm"; onClicked: currentTab = 1 }
            Button { text: "Hồ sơ"; onClicked: currentTab = 2 }
        }
    }
}
