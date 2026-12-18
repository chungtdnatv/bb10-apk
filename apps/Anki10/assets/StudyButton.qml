import bb.cascades 1.4
Container {
    id: control
    property string text: ""
    property bool primary: false
    signal clicked()
    accessibility.name: control.text
    horizontalAlignment: HorizontalAlignment.Fill
    preferredWidth: 0
    minWidth: 0
    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
    topPadding: ui.du(1.3)
    bottomPadding: ui.du(1.3)
    leftMargin: ui.du(0.25)
    rightMargin: ui.du(0.25)
    opacity: enabled ? 1 : 0.5
    background: primary ? Color.create("#74ecd2") : Color.create("#203553")
    Label {
        text: control.text
        textFormat: TextFormat.Plain
        horizontalAlignment: HorizontalAlignment.Center
        textStyle {
            fontWeight: FontWeight.Bold
            fontSize: FontSize.Small
            color: control.primary ? Color.create("#092737") : Color.create("#e2edff")
        }
    }
    gestureHandlers: [ TapHandler { onTapped: { if(control.enabled)control.clicked(); } } ]
}
