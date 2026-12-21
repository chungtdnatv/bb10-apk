import bb.cascades 1.4
Container {
    id: row
    property string caption: ""
    signal chosen()
    visible: caption.length>0
    accessibility.name: caption
    horizontalAlignment: HorizontalAlignment.Fill
    background: Color.create("#203553")
    topPadding: ui.du(1.2);bottomPadding: ui.du(1.2)
    leftPadding: ui.du(1.5);rightPadding: ui.du(1.5)
    topMargin: ui.du(0.6)
    Label { text: row.caption;textFormat: TextFormat.Plain;multiline: true;textStyle.color: Color.White }
    gestureHandlers: [ TapHandler { onTapped: row.chosen() } ]
}
