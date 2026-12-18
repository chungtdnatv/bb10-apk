import bb.cascades 1.4
Container {
    id: score
    signal chosen()
    property string caption
    property string period
    property variant tint
    preferredWidth: 0
    minWidth: 0
    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
    topPadding: ui.du(1);bottomPadding: ui.du(1)
    leftMargin: ui.du(0.2)
    rightMargin: ui.du(0.2)
    Container { preferredHeight: ui.du(0.35);horizontalAlignment: HorizontalAlignment.Fill;background: score.tint }
    background: Color.create("#21344B")
    accessibility.name: caption+" "+period
    Label { text: score.caption;horizontalAlignment: HorizontalAlignment.Center;textStyle { color: score.tint;fontWeight: FontWeight.Bold } }
    Label { text: score.period;horizontalAlignment: HorizontalAlignment.Center;textStyle { color: Color.White;fontSize: FontSize.XSmall } }
    gestureHandlers: [TapHandler { onTapped: score.chosen() }]
}
