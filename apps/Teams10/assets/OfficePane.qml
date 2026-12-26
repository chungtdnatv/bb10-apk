import bb.cascades 1.4
import QtQuick 1.0
import "TeamsCore.js" as Teams

Container {
    id: pane
    property variant owner: null
    property bool tagsOnly: false
    property bool agenda: !tagsOnly && section==="calendar"
    property int mode: 0
    property double anchor: new Date().getTime()
    property variant period: Teams.calendarRange(anchor,mode)
    property bool light: owner?owner.light:false
    function moveDate(step) {
        anchor=step?Teams.calendarShift(anchor,mode,step):new Date().getTime();
        browse("calendar");
    }
    function showDay(day) {
        if(busy)return;
        anchor=day;
        if(mode!==0)views.selectedIndex=0;
        else browse("calendar");
    }
    function weekday(i) {
        var name=i===6?"CN":"T"+(i+2);
        return mode===1?name+"\n"+new Date(Teams.calendarShift(period.start,0,i)).getDate():name;
    }
    property int unread: 0
    property string summary: ""
    property bool busy: false
    property int limit: 10
    property bool moreRows: false
    property variant tagRows: []
    property int revision: -1
    property string section: "calendar"
    property string team: ""
    property string channel: ""
    property string heading: ""
    horizontalAlignment: HorizontalAlignment.Fill
    verticalAlignment: VerticalAlignment.Fill

    function render(state) {
        unread=state.tagCount||0;
        busy=tagsOnly?!!state.scanning:!!state.officeBusy;
        summary=tagsOnly?state.scanning?state.scanStatus||"Đang quét…":(state.tags||[]).length?"":"Chưa có lượt nhắc tên":state.officeStatus||"";

        var data=tagsOnly?state.tags:state.officeRows;
        var next=tagsOnly?state.tagsRevision:state.officeRevision;
        if(revision===next)return;
        revision=next;
        if(tagsOnly){
            tagRows=Teams.syncRows(rows,tagRows,Teams.mentionRows(data||[]));
            return;
        }
        rows.clear();
        moreRows=!agenda&&!tagsOnly&&!!data&&data.length>limit;
        if(agenda){
            gridRows.clear();
            var timeline=Teams.calendarRows(data||[],anchor,mode,new Date().getTime());
            var model=mode===0?rows:gridRows;
            model.append(timeline);
            if(!busy&&owner&&owner.authenticated)scrollTimer.restart();
            return;
        }
        if(data&&data.length)rows.append(data.slice(0,limit));
    }
    function browse(kind,t,c,label) {
        if(!Teams.controller()||!owner||!owner.authenticated)return;
        limit=10;section=kind;team=t||"";channel=c||"";heading=label||"";
        rows.clear();gridRows.clear();moreRows=false;
        Teams.controller().browse(section,team,channel,heading,false,agenda?period:null);
    }
    function openItem(r) {
        if(busy&&!tagsOnly)return;
        if(tagsOnly){
            r=JSON.parse(JSON.stringify(r));Teams.controller().readTag(r.key);
            if(!r.channel)owner.openMention(r.chat,r.caption,r.id);
            else if(!r.url||!teamsNet.openMicrosoft(r.url))summary="Không mở được liên kết. Xem kênh trong 365.";
        }else if(r.url){
            if(!teamsNet.openMicrosoft(r.url))summary="Không mở được liên kết trên BB10.";
        }else if(r.chat)owner.openChat({id:r.chat,title:r.title,callUser:r.callUser,type:"oneOnOne"});
        else if(r.oid)Teams.controller().presence(r.oid);
        else if(r.channel)browse("posts",r.team,r.channel,r.title);
        else if(r.team)browse("channels",r.team,"",r.title);
    }
    Label {
        text: pane.tagsOnly?"@Nhắc tôi"+(pane.unread?" · "+pane.unread:""):"Microsoft 365"
        textStyle { fontSize: FontSize.XLarge;fontWeight: FontWeight.Bold }
    }
    Container {
        visible: pane.tagsOnly
        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
        Button { text: "Quét chat";enabled: !pane.busy;onClicked: Teams.controller().scanTags() }
        Button { text: "Đã đọc hết";enabled: pane.unread>0;onClicked: Teams.controller().readTag("") }
    }
    SegmentedControl {
        id: tabs
        visible: !pane.tagsOnly
        enabled: !pane.busy
        options: [
            Option { text: "Lịch";selected: true },
            Option { text: "Teams" },
            Option { text: "Online" },
            Option { text: "Chat mới" }
        ]
        onSelectedIndexChanged: {
            if(!pane.visible||pane.tagsOnly||selectedIndex<0)return;
            if(selectedIndex===3){pane.section="new";pane.heading="";pane.summary="";Teams.controller().newChatForm();}
            else pane.browse(["calendar","teams","presence"][selectedIndex]);
        }
    }
    Container {
        visible: !pane.tagsOnly && pane.section==="new"
        TextField { id: address;hintText: "Tài khoản Microsoft 365 (UPN)" }
        Button {
            text: "Tạo hoặc mở chat riêng"
            enabled: !pane.busy && Teams.callLink(address.text,false).length>0
            onClicked: Teams.controller().createChat(address.text)
        }
    }
    Container {
        visible: !pane.tagsOnly && !pane.agenda && pane.section!=="new"
        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
        Button {
            enabled: !pane.busy
            text: pane.section==="posts"||pane.section==="channels"?"Quay lại":"Làm mới"
            onClicked: {
                if(pane.section==="posts")pane.browse("channels",pane.team);
                else if(pane.section==="channels")pane.browse("teams");
                else pane.browse(pane.section);
            }
        }
        Button { text: "Đồng bộ đã đọc";enabled: !pane.busy;onClicked: Teams.controller().syncRead() }
    }
    SegmentedControl {
        id: views
        visible: pane.agenda
        enabled: !pane.busy
        options: [
            Option { text: "Ngày";selected: true },
            Option { text: "Tuần" },
            Option { text: "Tháng" }
        ]
        onSelectedIndexChanged: {
            if(selectedIndex<0||pane.mode===selectedIndex)return;
            pane.mode=selectedIndex;
            pane.browse("calendar");
        }
    }
    Container {
        visible: pane.agenda
        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
        Button { text: "‹";preferredWidth: ui.du(8);enabled: !pane.busy;onClicked: pane.moveDate(-1) }
        Label {
            layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            text: pane.period.label
            verticalAlignment: VerticalAlignment.Center
            textStyle { fontSize: FontSize.Small;fontWeight: FontWeight.Bold;textAlign: TextAlign.Center }
        }
        Button { text: "›";preferredWidth: ui.du(8);enabled: !pane.busy;onClicked: pane.moveDate(1) }
        Button { text: "Hôm nay";preferredWidth: ui.du(16);enabled: !pane.busy;onClicked: pane.moveDate(0) }
    }
    Label {
        visible: text.length>0
        text: (pane.heading?pane.heading+" · ":"")+pane.summary
        textFormat: TextFormat.Plain;multiline: true;textStyle.fontSize: FontSize.XSmall
    }
    Button {
        visible: pane.moreRows
        enabled: !pane.busy
        text: "Xem thêm"
        onClicked: {
            pane.limit+=10;
            pane.revision=-1;pane.render(Teams.controller().state);
        }
    }
    ActivityIndicator { running: pane.busy;visible: running;horizontalAlignment: HorizontalAlignment.Center }
    Container {
        visible: pane.agenda && pane.mode>0
        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
        Label { visible: pane.mode===1;preferredWidth: ui.du(6);text: "Giờ";textStyle.fontSize: FontSize.XSmall }
        Label { layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            text: pane.weekday(0);multiline: true;textStyle { fontSize: FontSize.XSmall;textAlign: TextAlign.Center } }
        Label { layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            text: pane.weekday(1);multiline: true;textStyle { fontSize: FontSize.XSmall;textAlign: TextAlign.Center } }
        Label { layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            text: pane.weekday(2);multiline: true;textStyle { fontSize: FontSize.XSmall;textAlign: TextAlign.Center } }
        Label { layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            text: pane.weekday(3);multiline: true;textStyle { fontSize: FontSize.XSmall;textAlign: TextAlign.Center } }
        Label { layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            text: pane.weekday(4);multiline: true;textStyle { fontSize: FontSize.XSmall;textAlign: TextAlign.Center } }
        Label { layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            text: pane.weekday(5);multiline: true;textStyle { fontSize: FontSize.XSmall;textAlign: TextAlign.Center } }
        Label { layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            text: pane.weekday(6);multiline: true;textStyle { fontSize: FontSize.XSmall;textAlign: TextAlign.Center } }
    }
    ListView {
        id: calendarGrid
        visible: pane.agenda && pane.mode>0
        layoutProperties: StackLayoutProperties { spaceQuota: 1 }
        property bool month: pane.mode===2
        property bool light: pane.light
        function selectDay(day){pane.showDay(day);}
        dataModel: ArrayDataModel { id: gridRows }
        listItemComponents: [ListItemComponent {
            type: ""
            Container {
                id: week
                horizontalAlignment: HorizontalAlignment.Fill
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                Label { visible: !week.ListItem.view.month;preferredWidth: ui.du(6);text: ListItemData.axis;multiline: true;textStyle.fontSize: FontSize.XSmall }
                CalendarCell { item: ListItemData.c0;month: week.ListItem.view.month;light: week.ListItem.view.light;onChosen: week.ListItem.view.selectDay(day) }
                CalendarCell { item: ListItemData.c1;month: week.ListItem.view.month;light: week.ListItem.view.light;onChosen: week.ListItem.view.selectDay(day) }
                CalendarCell { item: ListItemData.c2;month: week.ListItem.view.month;light: week.ListItem.view.light;onChosen: week.ListItem.view.selectDay(day) }
                CalendarCell { item: ListItemData.c3;month: week.ListItem.view.month;light: week.ListItem.view.light;onChosen: week.ListItem.view.selectDay(day) }
                CalendarCell { item: ListItemData.c4;month: week.ListItem.view.month;light: week.ListItem.view.light;onChosen: week.ListItem.view.selectDay(day) }
                CalendarCell { item: ListItemData.c5;month: week.ListItem.view.month;light: week.ListItem.view.light;onChosen: week.ListItem.view.selectDay(day) }
                CalendarCell { item: ListItemData.c6;month: week.ListItem.view.month;light: week.ListItem.view.light;onChosen: week.ListItem.view.selectDay(day) }
            }
        }]
    }
    attachedObjects: [
        Timer {
            id: scrollTimer
            interval: 60
            onTriggered: {
                if(!pane.visible||!pane.agenda||pane.busy)return;
                if(pane.mode===1&&gridRows.size()>8){
                    var top=8;
                    for(var i=0;i<8;i++){
                        var block=gridRows.data([i]);
                        for(var d=0;d<7;d++)if(block["c"+d].count)top=Math.min(top,i);
                    }
                    calendarGrid.scrollToItem([top],ScrollAnimation.None);
                }
                if(pane.mode===2&&gridRows.size())calendarGrid.scrollToItem([0],ScrollAnimation.None);
                if(pane.mode===0&&rows.size()){
                    var target=7;
                    for(var k=0;k<rows.size();k++)if(rows.data([k]).occupied){target=Math.max(0,k-1);break;}
                    timelineList.scrollToItem([target],ScrollAnimation.None);
                }
            }
        }
    ]
    ListView {
        id: timelineList
        visible: !pane.agenda || pane.mode===0
        property bool agenda: pane.agenda
        property bool light: pane.light
        layoutProperties: StackLayoutProperties { spaceQuota: 1 }
        dataModel: ArrayDataModel { id: rows }
        listItemComponents: [ListItemComponent {
            type: ""
            Container {
                id: line
                horizontalAlignment: HorizontalAlignment.Fill
                background: line.ListItem.view.agenda&&ListItemData.occupied?(line.ListItem.view.light?Color.create("#e0e6ff"):Color.create("#30345a")):Color.Transparent
                Label { visible: line.ListItem.view.agenda;text: ListItemData.stamp||"";textStyle { fontSize: FontSize.Small;color: line.ListItem.view.light?Color.create("#49499e"):Color.create("#b9c1ff") } }
                topPadding: ui.du(1);bottomPadding: ui.du(1)
                Label { visible: text.length>0;multiline: true;text: ListItemData.title||"";textFormat: TextFormat.Plain;textStyle.fontWeight: FontWeight.Bold }
                Label { visible: text.length>0;text: ListItemData.detail||"";textFormat: TextFormat.Plain;multiline: true;textStyle.fontSize: FontSize.Small }
                Label { visible: !line.ListItem.view.agenda && text.length>0;text: ListItemData.stamp||"";textStyle.fontSize: FontSize.XSmall }
                Divider {}
            }
        }]
        onTriggered: pane.openItem(dataModel.data(indexPath))
    }
}
