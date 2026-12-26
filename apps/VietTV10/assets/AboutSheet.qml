import bb.cascades 1.4
import bb.system 1.0
import "about.js" as About

// Giới thiệu ứng dụng, thông tin tác giả và cách kết bạn qua BBM bằng PIN.
// Chữ nghĩa nằm ở about.js, phần QML chỉ dựng màn hình.
Sheet {
    id: about

    onOpened: {
        copyToast.body=""
    }

    Page {
        titleBar: TitleBar {
            title: "Cài đặt"
            dismissAction: ActionItem { title: "Đóng"; onTriggered: about.close() }
        }
        Container {
            background: Color.create("#08111f")
            horizontalAlignment: HorizontalAlignment.Fill
            verticalAlignment: VerticalAlignment.Fill
            layout: DockLayout {}
            ScrollView {
                horizontalAlignment: HorizontalAlignment.Fill
                verticalAlignment: VerticalAlignment.Fill
                Container {
                    horizontalAlignment: HorizontalAlignment.Fill
                    leftPadding: ui.du(1); rightPadding: ui.du(1)
                    topPadding: ui.du(0.8); bottomPadding: ui.du(1.2)
                    layout: StackLayout { orientation: LayoutOrientation.TopToBottom }

                    // Tiêu đề: biểu tượng + tên và phiên bản
                    Container {
                        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                        Container {
                            preferredWidth: ui.du(8); preferredHeight: ui.du(8)
                            layout: DockLayout {}
                            ImageView {
                                imageSource: "asset:///brand-mark.png"
                                scalingMethod: ScalingMethod.AspectFit
                                horizontalAlignment: HorizontalAlignment.Fill
                                verticalAlignment: VerticalAlignment.Fill
                            }
                        }
                        Container {
                            leftPadding: ui.du(0.8)
                            verticalAlignment: VerticalAlignment.Center
                            layout: StackLayout { orientation: LayoutOrientation.TopToBottom }
                            Label {
                                text: "VietTV 10"
                                textStyle { color: Color.White; fontWeight: FontWeight.Bold; base: SystemDefaults.TextStyles.TitleText }
                            }
                            Label {
                                text: "Truyền hình Việt Nam trên BlackBerry 10 · v" + ota.currentVersion
                                textStyle { color: Color.create("#6de0c0"); fontSize: FontSize.XSmall }
                            }
                        }
                    }

                    SettingRow {
                        horizontalAlignment: HorizontalAlignment.Fill
                        text: "Cập nhật OTA"
                        detail: ota.currentVersion
                        onClicked: updates.open()
                    }
                    SettingRow {
                        horizontalAlignment: HorizontalAlignment.Fill
                        text: "Chế độ xem"
                        detail: tv.displayMode === 0 ? "Phủ đầy" : "Giữ tỉ lệ"
                        onClicked: tv.displayMode = tv.displayMode === 0 ? 1 : 0
                    }
                    // Câu giới thiệu duy nhất (about.js), gán thẳng từ JS.
                    Header { topMargin: ui.du(0.5); title: "Giới thiệu" }
                    Label {
                        text: About.INTRO.join("\n\n")
                        multiline: true
                        textFormat: TextFormat.Plain
                        textStyle { color: Color.create("#d9e3f0"); fontSize: FontSize.Small }
                    }

                    Divider { topMargin: ui.du(0.3); bottomMargin: ui.du(0.1) }

                    Header { title: "Tác giả" }
                    Container {
                        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                        Container {
                            preferredWidth: ui.du(6); preferredHeight: ui.du(6)
                            background: Color.create("#6de0c0")
                            layout: DockLayout {}
                            Label {
                                text: "C"
                                horizontalAlignment: HorizontalAlignment.Center
                                verticalAlignment: VerticalAlignment.Center
                                textStyle { color: Color.create("#08111f"); fontWeight: FontWeight.Bold; base: SystemDefaults.TextStyles.TitleText }
                            }
                        }
                        Container {
                            leftPadding: ui.du(0.8)
                            verticalAlignment: VerticalAlignment.Center
                            layout: StackLayout { orientation: LayoutOrientation.TopToBottom }
                            Label {
                                text: About.AUTHOR
                                textStyle { color: Color.White; fontWeight: FontWeight.Bold; base: SystemDefaults.TextStyles.SubtitleText }
                            }
                            Label {
                                text: "Phát triển ứng dụng VietTV 10"
                                textStyle { color: Color.create("#a8bbcf"); fontSize: FontSize.XSmall }
                            }
                            Label {
                                text: About.EMAIL
                                textFormat: TextFormat.Plain
                                textStyle { color: Color.create("#6de0c0"); fontSize: FontSize.XSmall }
                            }
                        }
                    }
                    Label {
                        topMargin: ui.du(0.3)
                        multiline: true
                        text: "© 2026 " + About.AUTHOR + ". Cảm ơn bạn đã dùng VietTV 10!"
                        textStyle { color: Color.create("#91a7bd"); fontSize: FontSize.XSmall }
                    }

                    // PIN BBM: chỉ PIN và nút sao chép, không thêm chú thích dài dòng.
                    Container {
                        topMargin: ui.du(0.6)
                        horizontalAlignment: HorizontalAlignment.Fill
                        background: Color.create("#12202f")
                        leftPadding: ui.du(0.8); rightPadding: ui.du(0.8)
                        topPadding: ui.du(0.6); bottomPadding: ui.du(0.4)
                        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                        Label {
                            text: "BBM PIN: " + About.prettyPin(About.PIN)
                            verticalAlignment: VerticalAlignment.Center
                            textFormat: TextFormat.Plain
                            textStyle { color: Color.create("#6de0c0"); fontWeight: FontWeight.Bold; fontSize: FontSize.Large }
                        }
                        SettingRow {
                            text: "Sao chép PIN"
                            preferredWidth: ui.du(24)
                            verticalAlignment: VerticalAlignment.Center
                            leftMargin: ui.du(0.6)
                            onClicked: {
                                // Chép qua C++: đối tượng Clipboard của QML nằm ở internal import.
                                if (tv.setClipboard(About.PIN)) {
                                    copyToast.body="Đã sao chép PIN "+About.prettyPin(About.PIN)
                                    copyToast.show()
                                }
                            }
                        }
                    }

                }
            }

        }
    }
    attachedObjects: [
        UpdateSheet { id: updates },
        SystemToast { id: copyToast; body: "" }
    ]
}
