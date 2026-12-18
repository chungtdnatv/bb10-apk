import bb.cascades 1.4
import "TeamsCore.js" as Teams

Container {
    id: badges
    property string summary: ""
    property bool light: false
    property bool ready: false
    property variant lines: []
    visible: lines.length>0
    function render(){
        var old=lines,result=[],items=Teams.reactionBadges(summary);
        for(var i=0;i<old.length;i++){badges.remove(old[i]);old[i].destroy();}
        var line,used=0;
        for(var j=0;j<items.length;j++){
            var item=items[j],weight=item.icon&&item.count<1000?1:3;
            if(!line||used+weight>3){
                line=lineDef.createObject();badges.add(line);result.push(line);used=0;
            }
            var tile=badgeDef.createObject();
            tile.icon=item.icon;tile.caption=item.label;tile.amount=String(item.count);
            line.add(tile);used+=weight;
        }
        lines=result;
    }
    onCreationCompleted: {ready=true;render();}
    onSummaryChanged: {if(ready)render();}
    attachedObjects: [
        ComponentDefinition {
            id: lineDef
            Container { layout: StackLayout { orientation: LayoutOrientation.LeftToRight } }
        },
        ComponentDefinition {
            id: badgeDef
            Container {
                id: tile
                property string icon: ""
                property string caption: ""
                property string amount: ""
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                background: badges.light?Color.create("#eef0ff"):Color.create("#222436")
                leftPadding: ui.du(0.8)
                rightPadding: ui.du(0.8)
                topPadding: ui.du(0.4)
                bottomPadding: ui.du(0.4)
                ImageView {
                    visible: !!tile.icon
                    imageSource: tile.icon?"asset:///images/emoji-mini/"+tile.icon+".png":""
                    preferredWidth: ui.du(3.4)
                    preferredHeight: ui.du(3.4)
                    scalingMethod: ScalingMethod.AspectFit
                    accessibility.name: tile.caption
                    verticalAlignment: VerticalAlignment.Center
                }
                Label {
                    text: (tile.icon?"":tile.caption+"  ")+tile.amount
                    textFormat: TextFormat.Plain
                    multiline: !tile.icon
                    verticalAlignment: VerticalAlignment.Center
                    textStyle { color: badges.light?Color.Black:Color.White;fontSize: FontSize.Small;fontWeight: FontWeight.Bold }
                }
            }
        }
    ]
}
