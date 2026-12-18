import bb.cascades 1.4

Container {
    id: tableBody
    property string bodyText: ""
    property real viewport: ui.du(42)
    property bool light: false
    property int fontChoice: 1
    property variant blocks: []
    property bool ready: false
    visible: bodyText.length>0
    preferredWidth: viewport
    function rebuild(){
        var old=blocks;
        for(var i=0;i<old.length;i++){tableBody.remove(old[i]);old[i].destroy();}
        var result=[],lines=bodyText.split("\n"),budget=120;
        for(var j=0;bodyText&&j<lines.length;){
            var grid=lines[j].indexOf("\t")>=0,start=j,width=0;
            while(j<lines.length&&(lines[j].indexOf("\t")>=0)===grid){
                width=Math.max(width,lines[j].split("\t").length);j++;
            }
            var part;
            if(!grid||width*(j-start)>budget||result.length>=16){
                if(result.length>=16)j=lines.length;
                part=paragraph.createObject();
                part.text=lines.slice(start,j).join("\n").replace(/\t/g," │ ");
            }else{
                budget-=width*(j-start);
                part=table.createObject();
                for(var r=start;r<j;r++){
                    var row=rowDef.createObject(),values=lines[r].split("\t");
                    for(var k=0;k<width;k++){
                        var box=cellDef.createObject();
                        box.value=values[k]||"—";
                        box.columns=width;
                        box.heading=r===start&&j-start>1;
                        box.alternate=(r-start)%2===1;
                        row.add(box);
                    }
                    part.appendRow(row);
                }
            }
            tableBody.add(part);result.push(part);
        }
        blocks=result;
    }
    onBodyTextChanged: {if(ready)rebuild();}
    onCreationCompleted: {ready=true;rebuild();}
    attachedObjects: [
        ComponentDefinition {
            id: paragraph
            Label {
                multiline: true
                textFormat: TextFormat.Plain
                maxWidth: tableBody.viewport
                textStyle {
                    color: tableBody.light?Color.Black:Color.White
                    fontSize: tableBody.fontChoice===0?FontSize.Small:tableBody.fontChoice===2?FontSize.Large:FontSize.Medium
                }
            }
        },
        ComponentDefinition {
            id: table
            ScrollView {
                preferredWidth: tableBody.viewport
                maxWidth: tableBody.viewport
                scrollViewProperties.scrollMode: ScrollMode.Horizontal
                function appendRow(row){matrix.add(row);}
                Container { id: matrix }
            }
        },
        ComponentDefinition {
            id: rowDef
            Container {
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                topMargin: 1
                bottomMargin: 1
            }
        },
        ComponentDefinition {
            id: cellDef
            Container {
                id: cell
                property string value: ""
                property bool heading: false
                property bool alternate: false
                property int columns: 1
                preferredWidth: Math.max(ui.du(15),Math.floor(tableBody.viewport/columns)-2)
                minWidth: preferredWidth
                maxWidth: preferredWidth
                leftMargin: 1
                rightMargin: 1
                leftPadding: ui.du(0.7)
                rightPadding: ui.du(0.7)
                topPadding: ui.du(0.6)
                bottomPadding: ui.du(0.6)
                verticalAlignment: VerticalAlignment.Fill
                background: heading?Color.create("#5154a8"):tableBody.light?
                    (alternate?Color.create("#edf0fc"):Color.create("#f7f8ff")):
                    (alternate?Color.create("#252836"):Color.create("#303448"))
                Label {
                    text: cell.value
                    textFormat: TextFormat.Plain
                    multiline: true
                    textStyle {
                        color: cell.heading||!tableBody.light?Color.White:Color.Black
                        fontSize: tableBody.fontChoice===2?FontSize.Medium:FontSize.Small
                        fontWeight: cell.heading?FontWeight.Bold:FontWeight.Normal
                    }
                }
            }
        }
    ]
}
