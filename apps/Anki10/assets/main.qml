import bb.cascades 1.4
import bb.cascades.pickers 1.0
import bb.multimedia 1.0
import bb.system 1.0
import QtQuick 1.0
import "Lesson.js" as Lesson

Page {
    id: page
    property string mode: "decks"
    property string deck: ""
    property variant item: ({})
    property bool practicing: false
    property bool revealed: false
    property bool working: false
    property bool fsrs: true
    property int today: 0
    property int done: 0
    property int goal: 0
    property string language: ""
    property variant libraryRows: []
    property variant suggested: null
    function filterDecks(languageName){
        language=languageName;
        var view=Lesson.library(libraryRows,language);
        suggested=view.pick;
        model.clear();
        if(view.rows.length)model.append(view.rows);
        empty.visible=!view.rows.length;
        list.scrollToPosition(ScrollPosition.Beginning,ScrollAnimation.None);
    }
    function begin(row){
        if(!row||working)return;
        deck=row.title;goal=Math.min(10,Lesson.pending(row));done=0;next(0);
    }
    function another(){
        var result=call("decks",{});
        if(!result)return;
        var view=Lesson.library(result.rows,language);
        for(var i=0;i<view.rows.length;i++){
            if(view.rows[i].title===deck&&Lesson.pending(view.rows[i])){begin(view.rows[i]);return;}
        }
        if(view.pick)begin(view.pick);
        else {show("decks");notify("Đã học hết thẻ đến hạn trong nhóm này.");}
    }
    property int editId: 0
    property string previous: "decks"
    property string face: revealed?"back":"front"
    property string picture: item[face+"Image"]||""
    property string sound: item[face+"Audio"]||""
    property bool studying: mode==="study"&&!!item.id
    property variant accent: Color.create("#68E4CC")
    property variant secondary: Color.create("#ABBCD1")
    function notify(text){toast.body=text;toast.show();}
    function call(action,data){
        var result=anki.call(action,data||{});
        if(result.error){notify(result.error);return null;}
        if(result.warning)notify(result.warning);
        return result;
    }
    function show(which){
        if(working)return;
        player.reset();delay.stop();mode=which;
        if(which==="settings"||which==="edit"||which==="study")return;
        var result=call(which,{term:search.text});
        model.clear();
        if(!result)return;
        if(which==="decks"){today=result.today;libraryRows=result.rows;filterDecks(language);return;}
        if(result.rows.length)model.append(result.rows);
        empty.visible=result.rows.length===0;
        list.scrollToPosition(ScrollPosition.Beginning,ScrollAnimation.None);
    }
    function next(id){
        player.reset();revealed=false;
        var c=call(id?"get":"next",{deck:deck,id:id||0});
        if(!c)return;
        item=c;mode="study";
        if(c.id)deck=c.deck;
        cardScroll.scrollToPoint(0,0,ScrollAnimation.None);
    }
    function select(row){
        if(mode==="decks"){
            if(practicing){
                var batch=call("practice",{deck:row.title});
                if(batch&&batch.rows.length)practice.setup(row.title,batch.rows);
                else if(batch)notify("Cần thẻ có chữ ở cả hai mặt, tối đa 160 ký tự mỗi mặt.");
            }else begin(row);
        }else if(mode==="search"){
            var c=call("get",{id:row.id});if(c&&c.id)edit(c);
        }
    }
    function rate(n){
        if(!studying||!revealed)return;
        if(call("rate",{id:item.id,grade:n})){done++;
            if(done>=goal){player.reset();revealed=false;item={};cardScroll.scrollToPoint(0,0,ScrollAnimation.None);}
            else next(0);}
    }
    function flip(){
        if(!studying)return;
        if(revealed){rate(3);return;}
        revealed=true;player.reset();cardScroll.scrollToPoint(0,0,ScrollAnimation.None);
    }
    function undo(){
        if(!done||mode!=="study")return;
        var r=call("undo");if(r){done=Math.max(0,done-1);next(r.id);}
    }
    function edit(c){
        previous=mode;editId=c.id||0;
        fieldDeck.text=c.deck||deck||"";
        front.text=c.a||"";back.text=c.b||"";
        show("edit");
    }
    function save(){
        var result=call("save",{id:editId,deck:fieldDeck.text,front:front.text,back:back.text});
        if(!result)return;
        deck=fieldDeck.text.trim();
        if(previous==="study"&&editId)next(editId);
        else if(previous==="decks"){language="";show("decks");}
        else show(previous==="search"?"search":"decks");
    }
    onCreationCompleted: {
        Application.themeSupport.setVisualStyle(VisualStyle.Dark);
        fsrs=anki.call("settings",{}).fsrs;show("decks");
    }
    shortcuts: [
        Shortcut { key: "Space";enabled: page.studying;onTriggered: page.flip() },
        Shortcut { key: "1";enabled: page.studying;onTriggered: page.rate(1) },
        Shortcut { key: "2";enabled: page.studying;onTriggered: page.rate(2) },
        Shortcut { key: "3";enabled: page.studying;onTriggered: page.rate(3) },
        Shortcut { key: "4";enabled: page.studying;onTriggered: page.rate(4) },
        Shortcut { key: "u";enabled: page.mode==="study";onTriggered: page.undo() },
        Shortcut { key: "e";enabled: page.studying;onTriggered: page.edit(page.item) }
    ]
    Container {
        background: Color.create("#0C1422")
        horizontalAlignment: HorizontalAlignment.Fill
        verticalAlignment: VerticalAlignment.Fill
        leftPadding: ui.du(2);rightPadding: ui.du(2);topPadding: ui.du(1);bottomPadding: ui.du(1)
        Container {
            layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
            horizontalAlignment: HorizontalAlignment.Fill
            Container {
                layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                Label {
                    text: page.mode==="decks"?"Học hôm nay":page.mode==="study"?page.deck:page.mode==="edit"?(page.editId?"Sửa thẻ":"Tạo thẻ"):page.mode==="stats"?"Thống kê":page.mode==="search"?"Tìm thẻ":"Cài đặt"
                    textFormat: TextFormat.Plain
                    textStyle { fontSize: FontSize.XLarge;fontWeight: FontWeight.Bold;color: Color.White }
                }
                Label {
                    text: page.mode==="decks"?"Đã học "+page.today+" lượt hôm nay":page.mode==="study"?"ĐÃ HỌC   "+page.done+" / "+Math.max(page.goal,page.done):"ANKI10   /   "+ota.currentVersion
                    textStyle { fontSize: FontSize.XSmall;color: page.accent;fontWeight: FontWeight.Bold }
                }
            }
            Button {
                enabled: !page.working
                preferredWidth: ui.du(20)
                text: page.mode==="decks"?"+ Tạo thẻ":page.mode==="edit"?"Hủy":"Bộ thẻ"
                onClicked: {
                    if(page.mode==="decks")page.edit({});
                    else if(page.mode==="edit")page.show(page.previous);
                    else page.show("decks");
                }
            }
        }
        Container {
            visible: page.mode==="decks"||page.mode==="search"||page.mode==="stats"
            layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            horizontalAlignment: HorizontalAlignment.Fill
            TextField { id: search;visible: page.mode==="search";hintText: "Tên bộ hoặc nội dung · tối đa 100 thẻ";onTextChanging: {if(page.mode==="search")delay.restart();} }
            Container {
                visible: page.mode==="decks"
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                StudyButton { text: page.practicing?"Về học":"Luyện tập";primary: page.practicing;onClicked: page.practicing=!page.practicing }
                StudyButton { text: "Tất cả";primary: page.language==="";onClicked: page.filterDecks("") }
                StudyButton { text: "Tiếng Anh";primary: page.language==="Anh";onClicked: page.filterDecks("Anh") }
                StudyButton { text: "Tiếng Nhật";primary: page.language==="Nhật";onClicked: page.filterDecks("Nhật") }
            }
            Container {
                visible: page.mode==="decks" && !!page.suggested && !page.practicing
                horizontalAlignment: HorizontalAlignment.Fill
                background: Color.create("#123c47")
                leftPadding: ui.du(1.5);rightPadding: ui.du(1.5)
                topPadding: ui.du(1);bottomPadding: ui.du(1)
                Label {
                    text: page.suggested?"GỢI Ý   /   "+page.suggested.title:""
                    textFormat: TextFormat.Plain
                    textStyle { color: page.accent; fontSize: FontSize.XSmall; fontWeight: FontWeight.Bold }
                }
                Button {
                    horizontalAlignment: HorizontalAlignment.Fill
                    text: page.suggested?"Bắt đầu học  ·  "+Math.min(10,Lesson.pending(page.suggested))+" lượt":""
                    enabled: !page.working
                    onClicked: page.begin(page.suggested)
                }
            }
            Label {
                visible: page.mode==="decks" && !empty.visible
                text: page.practicing?"Chọn bộ để luyện tự do · Giữ nguyên lịch ôn":page.suggested?"Hoặc chạm vào bộ bạn muốn học":"Bạn đã học hết thẻ đến hạn"
                textStyle { color: page.secondary; fontSize: FontSize.XSmall }
            }
            ActivityIndicator { running: page.working;visible: running;horizontalAlignment: HorizontalAlignment.Center }
            Label {
                id: empty
                text: page.mode==="decks"?"Bắt đầu với bộ thẻ đầu tiên.\nChọn + Tạo thẻ hoặc nhập tệp .apkg.":page.mode==="stats"?"Chưa có lượt ôn.":"Không tìm thấy thẻ."
                multiline: true;textStyle.color: page.secondary
            }
            ListView {
                id: list
                enabled: !page.working
                property bool decks: page.mode==="decks"
                layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                dataModel: ArrayDataModel { id: model }
                listItemComponents: [
                    ListItemComponent {
                        type: ""
                        Container {
                            id: row
                            horizontalAlignment: HorizontalAlignment.Fill
                            topPadding: ui.du(0.6);bottomPadding: ui.du(0.6)
                            Container {
                                horizontalAlignment: HorizontalAlignment.Fill
                                background: Color.create("#162841")
                                Container {
                                    visible: row.ListItem.view.decks
                                    preferredHeight: ui.du(0.3)
                                    horizontalAlignment: HorizontalAlignment.Fill
                                    background: ListItemData.title.indexOf("Nhật · ")===0 ? Color.create("#CEADFF") : Color.create("#72D4F9")
                                }
                                leftPadding: ui.du(2);rightPadding: ui.du(2);topPadding: ui.du(1.5);bottomPadding: ui.du(1.5)
                                Label { text: ListItemData.title+(row.ListItem.view.decks?"   ›":"");textFormat: TextFormat.Plain;textStyle { fontWeight: FontWeight.Bold;color: Color.White } }
                                Label {
                                    text: row.ListItem.view.decks?ListItemData.fresh+" mới   ·   "+(ListItemData.learn+ListItemData.review)+" cần ôn   ·   "+ListItemData.total+" thẻ":ListItemData.detail||""
                                    textFormat: TextFormat.Plain;textStyle { fontSize: FontSize.Small;color: Color.create("#68E4CC") }
                                }
                            }
                        }
                    }
                ]
                onTriggered: page.select(dataModel.data(indexPath))
            }
            Container {
                visible: page.mode==="decks"
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                StudyButton { text: "Nhập APKG";enabled: !page.working;onClicked: picker.open() }
                StudyButton { text: "Tìm thẻ";enabled: !page.working;onClicked: page.show("search") }
                StudyButton { text: "Thống kê";enabled: !page.working;onClicked: page.show("stats") }
                StudyButton { text: "Cài đặt";enabled: !page.working;onClicked: page.show("settings") }
            }
        }
        ScrollView {
            visible: page.mode==="edit"
            layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            Container {
                TextField { id: fieldDeck;hintText: "Tên bộ mới hoặc bộ đã có" }
                TextArea { id: front;hintText: "Câu hỏi, ví dụ: apple";preferredHeight: ui.du(16) }
                TextArea { id: back;hintText: "Đáp án, ví dụ: quả táo";preferredHeight: ui.du(16) }
                Button { text: "Lưu thẻ";onClicked: page.save() }
            }
        }
        Container {
            visible: page.mode==="study"
            horizontalAlignment: HorizontalAlignment.Fill
            layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            ProgressIndicator { fromValue: 0;toValue: Math.max(1,page.goal,page.done);value: page.done;horizontalAlignment: HorizontalAlignment.Fill }
            ScrollView {
                id: cardScroll
                layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                horizontalAlignment: HorizontalAlignment.Fill
                Container {
                    background: Color.create("#19283E")
                    horizontalAlignment: HorizontalAlignment.Fill
                    leftPadding: ui.du(2);rightPadding: ui.du(2);topPadding: ui.du(3);bottomPadding: ui.du(3)
                    Label { text: !page.studying?"HOÀN TẤT":page.revealed?"ĐÁP ÁN":"CÂU HỎI";textStyle { color: page.accent;fontSize: FontSize.Small } }
                    Label { visible: page.revealed;text: page.item.front||"";textFormat: TextFormat.Plain;multiline: true;textStyle.color: page.secondary }
                    Label {
                        text: !page.studying?(page.done?"Bạn đã học "+page.done+" lượt.":"Bộ này chưa có thẻ đến hạn."):page.item[page.face+"Html"]||""
                        multiline: true;textFormat: page.studying?TextFormat.Html:TextFormat.Plain
                        textStyle { fontSize: FontSize.XLarge;color: Color.White }
                    }
                    ImageView { visible: !!page.picture;imageSource: page.picture;scalingMethod: ScalingMethod.AspectFit;maxHeight: ui.du(27);horizontalAlignment: HorizontalAlignment.Center }
                    Button { visible: !!page.sound;text: "Phát âm thanh";onClicked: {player.reset();player.sourceUrl=page.sound;player.play();} }
                }
            }
            Label {
                visible: page.studying
                text: page.revealed?"Chọn mức nhớ. Thời gian bên dưới là lúc ôn lại.":"Hãy tự trả lời trước khi xem đáp án."
                multiline: true
                textStyle { color: page.secondary;fontSize: FontSize.XSmall }
            }
            Button { visible: page.studying&&!page.revealed;text: "Xem đáp án   ·   Space";horizontalAlignment: HorizontalAlignment.Fill;onClicked: page.flip() }
            Container {
                visible: page.studying&&page.revealed
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                horizontalAlignment: HorizontalAlignment.Fill
                Score { caption: "Quên";period: Lesson.interval(page.item.g1);tint: Color.create("#FF969B");onChosen: page.rate(1) }
                Score { caption: "Khó";period: Lesson.interval(page.item.g2);tint: Color.create("#FEC16F");onChosen: page.rate(2) }
                Score { caption: "Tốt";period: Lesson.interval(page.item.g3);tint: page.accent;onChosen: page.rate(3) }
                Score { caption: "Dễ";period: Lesson.interval(page.item.g4);tint: Color.create("#96C2FF");onChosen: page.rate(4) }
            }
            Container {
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                Button { visible: page.done>0;text: "Hoàn tác";onClicked: page.undo() }
                Button { visible: page.studying;text: "Sửa";onClicked: page.edit(page.item) }
                Button { visible: !page.studying;text: "Học tiếp";onClicked: page.another() }
            }
        }
        ScrollView {
            visible: page.mode==="settings"
            Container {
                CheckBox {
                    text: "Tự điều chỉnh lịch ôn (FSRS)";checked: page.fsrs
                    onCheckedChanged: {if(page.fsrs!==checked)page.fsrs=anki.call("settings",{fsrs:checked}).fsrs;}
                }
                Label { text: "Chọn Quên nếu chưa nhớ, Tốt nếu trả lời đúng. Để nhập bộ thẻ, dùng tệp APKG tương thích Anki cũ. Thẻ được nhập với lịch học mới.";multiline: true;textStyle.color: page.secondary }
                Button { text: "Sao lưu SQLite";onClicked: {var r=page.call("backup");if(r)page.notify("Downloads / "+r.file);} }
                Label { text: "Bản sao gồm nội dung và lịch ôn, lưu trong Downloads. Ảnh và âm thanh nằm riêng trong ứng dụng.";multiline: true;textStyle.color: page.secondary }
                Label { text: "Học liệu · Unicode CLDR 46.1 và kana-flashcards (jet). Từ vựng đã biên tập, kèm cách đọc chữ Hán.";multiline: true;textStyle.color: page.secondary }
                Button { text: "Giới thiệu Anki10";onClicked: credits.open() }
                Button { text: "Cập nhật OTA  ·  " + ota.currentVersion;onClicked: updates.open() }
            }
        }
    }
    attachedObjects: [
        FilePicker { id: picker;type: FileType.Other;mode: FilePickerMode.Picker;onFileSelected: {if(selectedFiles.length){page.working=true;anki.load(selectedFiles[0]);}} },
        Connections { target: anki;onImported: {page.working=false;page.show("decks");page.notify(message);} },
        Timer { id: delay;interval: 200;onTriggered: page.show("search") },
        MediaPlayer { id: player;onError: page.notify("Không phát được âm thanh.") },
        SystemToast { id: toast },
        PracticeSheet { id: practice },
        Sheet {
            id: credits
            Page {
                titleBar: TitleBar {
                    title: "Giới thiệu Anki10"
                    dismissAction: ActionItem { title: "Đóng";onTriggered: credits.close() }
                }
                ScrollView {
                    Container {
                        leftPadding: ui.du(2)
                        rightPadding: ui.du(2)
                        topPadding: ui.du(2)
                        Label { text: "Anki10  ·  " + ota.currentVersion;textStyle.fontWeight: FontWeight.Bold }
                        Container {
                            horizontalAlignment: HorizontalAlignment.Fill
                            background: Color.create("#152438")
                            leftPadding: ui.du(2)
                            rightPadding: ui.du(2)
                            topPadding: ui.du(1.6)
                            bottomPadding: ui.du(1.6)
                            Container {
                                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                                Container {
                                    preferredWidth: ui.du(6)
                                    preferredHeight: ui.du(6)
                                    background: Color.create("#6de0c0")
                                    layout: DockLayout {}
                                    Label {
                                        text: "C"
                                        horizontalAlignment: HorizontalAlignment.Center
                                        verticalAlignment: VerticalAlignment.Center
                                        textStyle { color: Color.create("#08111f");fontWeight: FontWeight.Bold;fontSize: FontSize.Large }
                                    }
                                }
                                Container {
                                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                                    leftPadding: ui.du(1)
                                    Label { text: "Cloud (ChungTD)";textStyle { color: Color.White;fontWeight: FontWeight.Bold } }
                                    Label { text: "Phát triển ứng dụng Anki10";multiline: true;textStyle { color: Color.create("#c7d7e8");fontSize: FontSize.Small } }
                                }
                            }
                            Label { text: "chungtd.natv@gmail.com";textFormat: TextFormat.Plain;multiline: true;textStyle { color: Color.create("#6de0c0");fontSize: FontSize.Small } }
                            Label { text: "BBM PIN  ·  2C21 B67C";textStyle { color: Color.White;fontWeight: FontWeight.Bold } }
                            Button {
                                text: "Sao chép PIN"
                                onClicked: { text=anki.copyPin()?"Đã sao chép PIN":"Thử lại" }
                            }
                        }
                    }
                }
            }
        },
        UpdateSheet { id: updates }
    ]
}
