import bb.cascades 1.4
import "TeamsCore.js" as Teams

Container {
    id: preview
    property string author: ""
    property string portrait: ""
    property string excerpt: ""
    property bool light: false
    visible: author.length>0 || excerpt.length>0
    background: light?Color.create("#eff0fb"):Color.create("#25263b")
    layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
    rightPadding: ui.du(1)
    Container {
        preferredWidth: ui.du(0.4)
        verticalAlignment: VerticalAlignment.Fill
        background: Color.create("#8588ef")
    }
    Container {
        layout: DockLayout {}
        preferredWidth: ui.du(4)
        preferredHeight: ui.du(4)
        topMargin: ui.du(1)
        background: Color.create("#5052a5")
        ImageView {
            imageSource: preview.portrait
            scalingMethod: ScalingMethod.AspectFit
            horizontalAlignment: HorizontalAlignment.Fill
            verticalAlignment: VerticalAlignment.Fill
        }
        Label {
            visible: !preview.portrait || preview.portrait.indexOf("asset:///images/avatar-")===0
            text: Teams.initial(preview.author||"?")
            textFormat: TextFormat.Plain
            horizontalAlignment: HorizontalAlignment.Center
            verticalAlignment: VerticalAlignment.Center
            textStyle { color: Color.White;fontSize: FontSize.Small }
        }
    }
    Container {
        layoutProperties: StackLayoutProperties { spaceQuota: 1 }
        topPadding: ui.du(0.6)
        bottomPadding: ui.du(0.6)
        Label {
            text: preview.author||"Tin gốc"
            textFormat: TextFormat.Plain
            textStyle { fontWeight: FontWeight.Bold;fontSize: FontSize.Small;color: preview.light?Color.create("#41439b"):Color.create("#c3c5ff") }
        }
        Label {
            text: preview.excerpt.length>220?preview.excerpt.slice(0,220)+"…":preview.excerpt
            textFormat: TextFormat.Plain
            multiline: true
            textStyle { fontSize: FontSize.Small;color: preview.light?Color.Black:Color.White }
        }
    }
}
