import bb.cascades 1.4

// A tab of the bottom bar: an icon (a compact square) over a label that takes the rest of the
// tab height. The main action (accent) shows a teal line on its top edge.
// Container + TapHandler (Cascades' Button is tall, themed and cannot be restyled).
Container {
    id: tab
    property string text: ""
    property string icon: ""
    property bool accent: false
    signal tapped()
    accessibility.name: tab.text
    horizontalAlignment: HorizontalAlignment.Fill
    verticalAlignment: VerticalAlignment.Fill
    leftMargin: ui.du(0.12); rightMargin: ui.du(0.12)
    background: tab.accent ? Color.create("#11473f") : Color.create("#172c44")
    opacity: tab.enabled ? 1.0 : 0.4
    layout: StackLayout { orientation: LayoutOrientation.TopToBottom }
    Container {
        horizontalAlignment: HorizontalAlignment.Fill
        preferredHeight: ui.du(0.6)
        background: tab.accent ? Color.create("#6de0c0") : Color.create("#132338")
    }
    Container {
        layoutProperties: StackLayoutProperties { spaceQuota: 1 }
        horizontalAlignment: HorizontalAlignment.Fill
        verticalAlignment: VerticalAlignment.Fill
        layout: StackLayout { orientation: LayoutOrientation.TopToBottom }
        ImageView {
            visible: tab.icon.length > 0
            imageSource: tab.icon
            preferredWidth: ui.du(4.8)
            preferredHeight: ui.du(4.8)
            horizontalAlignment: HorizontalAlignment.Center
            verticalAlignment: VerticalAlignment.Center
            topMargin: ui.du(0.2)
            scalingMethod: ScalingMethod.AspectFit
        }
        Label {
            text: tab.text
            layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            horizontalAlignment: HorizontalAlignment.Center
            verticalAlignment: VerticalAlignment.Center
            multiline: false
            textFormat: TextFormat.Plain
            textStyle {
                color: tab.accent ? Color.create("#6de0c0") : Color.White
                fontWeight: FontWeight.Bold
                fontSize: tab.icon.length > 0 ? FontSize.XXSmall : FontSize.Large
                textAlign: TextAlign.Center
            }
        }
    }
    gestureHandlers: [ TapHandler { onTapped: { if (tab.enabled) tab.tapped() } } ]
}
