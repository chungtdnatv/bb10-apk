import bb.cascades 1.4
Container {
    id: row
    property string text
    property string detail: ""
    signal clicked()
    accessibility.name: text+" "+detail
    horizontalAlignment: HorizontalAlignment.Fill
    background: Color.create("#172c44")
    leftPadding: ui.du(1.5)
    rightPadding: ui.du(1.5)
    topPadding: ui.du(1.6)
    bottomPadding: ui.du(1.6)
    layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
    Label {
        text: row.text
        layoutProperties: StackLayoutProperties { spaceQuota: 1 }
        textStyle { color: Color.White; fontSize: FontSize.Small }
    }
    Label {
        text: row.detail+"  ›"
        textStyle { color: Color.create("#86f5db"); fontSize: FontSize.Small }
    }
    gestureHandlers: [ TapHandler { onTapped: row.clicked() } ]
}
