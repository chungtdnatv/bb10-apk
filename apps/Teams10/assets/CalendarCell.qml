import bb.cascades 1.4

Container {
    id: cell
    property variant item: null
    property bool month: false
    property bool light: false
    signal chosen(double day)
    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
    preferredHeight: month?ui.du(8):ui.du(5)
    background: item && item.count?Color.create("#5354ad"):item && item.today?
        (light?Color.create("#d5dcff"):Color.create("#393962")):(light?Color.create("#f0f2f8"):Color.create("#252735"))
    layout: DockLayout {}
    Container {
        horizontalAlignment: HorizontalAlignment.Center
        verticalAlignment: VerticalAlignment.Center
        Label {
            visible: cell.month
            text: cell.item?cell.item.label:""
            opacity: cell.item && cell.item.dim?0.5:1
            horizontalAlignment: HorizontalAlignment.Center
            textStyle { fontSize: FontSize.Small;fontWeight: FontWeight.Bold;color: cell.light&&!(cell.item&&cell.item.count)?Color.Black:Color.White }
        }
        Label {
            visible: !!cell.item && cell.item.count>0
            text: cell.item?"• "+cell.item.count:""
            horizontalAlignment: HorizontalAlignment.Center
            textStyle { fontSize: FontSize.XSmall;color: Color.White }
        }
    }
    gestureHandlers: [ TapHandler { onTapped: { if(cell.item)cell.chosen(cell.item.day); } } ]
}
