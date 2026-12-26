            Container {
                horizontalAlignment: HorizontalAlignment.Fill
                background: Color.create("#142339")
                leftPadding: 18
                rightPadding: 18
                topPadding: 10
                bottomPadding: 10
                Label {
                    visible: playerPage.ccOn
                    horizontalAlignment: HorizontalAlignment.Fill
                    text: playerPage.ccLine || "♪"
                    multiline: true
                    textFormat: TextFormat.Plain
                    textStyle { color: Color.White; fontSize: FontSize.Large; textAlign: TextAlign.Center }
                }
                Container {
                    layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                    Button {
                        text: playerPage.ccMenu ? "Đóng" : "CC · Phụ đề"
                        onClicked: playerPage.ccMenu=!playerPage.ccMenu
                    }
                    Button {
                        visible: playerPage.ccRows.length>0
                        text: playerPage.ccOn?"Tắt CC":"Bật CC"
                        onClicked: playerPage.ccOn=!playerPage.ccOn
                    }
                }
                Container {
                    visible: playerPage.ccMenu
                    horizontalAlignment: HorizontalAlignment.Fill
                    Button {
                        visible: /^https:\/\//i.test(playerPage.ccUrl)
                        text: "Tải lại từ podcast"
                        onClicked: playerPage.loadCaptions(playerPage.ccUrl)
                    }
                    Label {
                        text: playerPage.ccNote || (playerPage.ccUrl?"Đã tìm thấy nguồn phụ đề.":"Tập này chưa có nguồn phụ đề đồng bộ. Chọn SRT, VTT hoặc JSON.")
                        multiline: true
                        textStyle.color: Color.create("#bcd6ee")
                    }
                    Container {
                        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                        Button { text: "Chọn tệp";onClicked: ccPicker.open() }
                        Button { text: "Dán";onClicked: playerPage.ccPaste=!playerPage.ccPaste }
                    }
                    TextArea { id: pasteBox;visible: playerPage.ccPaste;hintText: "Dán nội dung SRT hoặc VTT";preferredHeight: ui.du(18) }
                    Button {
                        visible: playerPage.ccPaste
                        text: "Dùng phụ đề này"
                        onClicked: {playerPage.ccTicket++;playerPage.applyCaptions(pasteBox.text)}
                    }
                    Label {
                        visible: playerPage.ccRows.length>0
                        text: "Độ trễ phụ đề  "+(playerPage.ccOffset/1000).toFixed(1)+" s"
                        textStyle.color: Color.White
                    }
                    Container {
                        visible: playerPage.ccRows.length>0
                        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                        Button { text: "Sớm 0,5 s";onClicked: playerPage.ccOffset-=500 }
                        Button { text: "Muộn 0,5 s";onClicked: playerPage.ccOffset+=500 }
                    }
                }
            }
