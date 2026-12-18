            Container {
                horizontalAlignment: HorizontalAlignment.Fill
                background: Color.create("#152438")
                leftPadding: ui.du(2)
                rightPadding: ui.du(2)
                topPadding: ui.du(1.6)
                bottomPadding: ui.du(1.6)
                Container {
                    layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                    Container {
                        preferredWidth: ui.du(6)
                        preferredHeight: ui.du(6)
                        background: Color.create("#6de0c0")
                        layout: DockLayout {}
                        Label {
                            text: "C"
                            horizontalAlignment: HorizontalAlignment.Center
                            verticalAlignment: VerticalAlignment.Center
                            textStyle { color: Color.create("#08111f");fontWeight: FontWeight.Bold;fontSize: FontSize.Large }
                        }
                    }
                    Container {
                        layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                        leftPadding: ui.du(1)
                        Label { text: "Cloud (ChungTD)";textStyle { color: Color.White;fontWeight: FontWeight.Bold } }
                        Label { text: "Bổ sung phụ đề và AutoCC cho Podcast10";multiline: true;textStyle { color: Color.create("#c7d7e8");fontSize: FontSize.Small } }
                    }
                }
                Label { text: "chungtd.natv@gmail.com";textFormat: TextFormat.Plain;multiline: true;textStyle { color: Color.create("#6de0c0");fontSize: FontSize.Small } }
                Label { text: "BBM PIN  ·  2C21 B67C";textStyle { color: Color.White;fontWeight: FontWeight.Bold } }

            }
