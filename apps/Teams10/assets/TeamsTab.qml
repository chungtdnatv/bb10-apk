import bb.cascades 1.4
Container {
    id: tab
    property bool light: false
    property string caption
    property string symbol: ""
    property string icon
    property bool selected
    signal chosen()
    preferredWidth: 0;minWidth: 0
    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
    verticalAlignment: VerticalAlignment.Center
    accessibility.name: caption
    Container {
        background: tab.light?Color.create("#494a86"):Color.Transparent
        horizontalAlignment: HorizontalAlignment.Center
        Label {
            visible: tab.symbol.length>0;text: tab.symbol
            preferredHeight: ui.du(5);preferredWidth: ui.du(5)
            textStyle { fontWeight: FontWeight.Bold;color: Color.White;textAlign: TextAlign.Center }
        }
        ImageView {
            visible: !tab.symbol
            preferredWidth: ui.du(5);preferredHeight: ui.du(5)
            imageSource: tab.icon?"asset:///images/"+tab.icon+".png":""
            scalingMethod: ScalingMethod.AspectFit
            opacity: tab.selected?1:0.65
        }
    }
    Label {
        text: tab.caption
        horizontalAlignment: HorizontalAlignment.Center
        topMargin: 0
        textStyle {
            color: tab.light?(tab.selected?Color.create("#343599"):Color.create("#464654")):(tab.selected?Color.create("#aaaaff"):Color.create("#c8c8c8"))
            fontSize: FontSize.Small
            fontWeight: tab.selected?FontWeight.Bold:FontWeight.Normal
        }
    }
    gestureHandlers: [TapHandler { onTapped: tab.chosen() }]
}
