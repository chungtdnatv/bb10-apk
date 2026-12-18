import bb.cascades 1.4
import QtQuick 1.0
import bb.system 1.0
import "TeamsCore.js" as Teams

Page {
    id: chat
    property string mentionTarget: ""
    property int jumpIndex: -1
    property variant mediaSheet: null
    function suspendMedia(){if(mediaSheet)mediaSheet.stop(false);}
    function attachments(){
        if(!mediaSheet)mediaSheet=mediaDef.createObject();
        if(mediaSheet)mediaSheet.open();
        else {featureToast.body="Không mở được bộ chọn tệp.";featureToast.show();}
    }
    function reaction(value){
        Teams.controller().react(selectedMessage.id,value,removeCheck.checked);
        actionsSheet.close();
    }
    property variant appRoot: null
    property bool direct: false
    property string callUser: ""
    property bool videoMode: false
    property bool pairedMode: false
    property bool hasPicture: false
    property string bridgeStatus: ""
    property string chatId: ""
    property string chatTitle: ""
    property string chatAvatar: ""
    property string chatSubtitle: "Trò chuyện Teams"
    property bool emojiOpen: false
    property string statusText: ""
    property bool sending: false
    property bool loading: false
    property bool hasMore: false
    property int headerRevision: -1
    property int revision: -1
    property variant displayed: []
    property string storedDraft: ""
    property bool scrollPending: true
    property int unseen: 0
    property string latestId: ""
    property variant rows: []
    property variant saved: ({})
    property variant replyTo: null
    property variant selectedMessage: null
    property bool onlySaved: false
    property bool searching: false
    property bool draftReady: false
    property bool light: appRoot?appRoot.light:false
    property int fontChoice: appRoot?appRoot.fontChoice:1
    property bool shortcutsAllowed: !draft.focused && !messageSearch.focused && !recipient.focused && !pcIp.focused && !pcKey.focused
    function restoreDraft(extra) {
        var api=Teams.controller();
        saved=api.local("saved:"+chatId,{});
        var old=api.draft(chatId);storedDraft=old;
        draft.text=old+(old && extra?"\n":"")+(extra||"");
        draftReady=true;
        if(extra)flushDraft();
    }
    function flushDraft() {
        draftTimer.stop();
        if(!draftReady||!chat.appRoot||!chat.appRoot.authenticated||!Teams.controller()||storedDraft===draft.text)return;
        if(Teams.controller().saveDraft(chatId,draft.text)===false){
            featureToast.body="Không lưu được bản nháp.";featureToast.show();
        }else storedDraft=draft.text;
    }
    function filterMessages() {
        renderDelay.stop();
        var list=Teams.messageResults(rows,saved,onlySaved,searching?messageSearch.text:"");
        displayed=Teams.syncRows(messageModel,displayed,list);
        jumpIndex=-1;
        for(var i=0;mentionTarget&&i<list.length;i++){
            if(mentionTarget&&list[i].id===mentionTarget)jumpIndex=i;
        }
        if(jumpIndex>=0&&scrollPending){bottomTimer.stop();scrollPending=false;jumpTimer.restart();}
        matchCount.text=list.length+" tin";
    }
    function toggleSearch() {
        searching=!searching;
        if(searching)messageSearch.requestFocus();
        else {messageSearch.text="";onlySaved=false;bottomTimer.restart();}
        filterMessages();
    }
    function chooseMessage(item) {
        selectedMessage={id:item.id,reactions:item.reactions,avatar:item.avatar,senderId:item.senderId,quoteName:item.quoteName,quoteText:item.quoteText,quoteAvatar:item.quoteAvatar,fileName:item.fileName,filesJson:item.filesJson,text:item.text,sender:item.sender,time:item.time,saved:item.saved,mine:item.mine,imagesJson:item.imagesJson};
        actionsSheet.open();
    }
    function reply() {
        if(!selectedMessage)return;
        chat.replyTo=selectedMessage;
        actionsSheet.close();
        draft.requestFocus();
    }
    function pin() {
        appRoot.togglePin(chatId);
        featureToast.body=appRoot.pins["$"+chatId]?"Đã ghim trò chuyện":"Đã bỏ ghim";
        featureToast.show();
    }
    shortcuts: [
        Shortcut { key: "s";enabled: chat.shortcutsAllowed;onTriggered: chat.toggleSearch() },
        Shortcut { key: "t";enabled: chat.shortcutsAllowed;onTriggered: messageList.scrollToPosition(ScrollPosition.Beginning,ScrollAnimation.None) },
        Shortcut { key: "b";enabled: chat.shortcutsAllowed;onTriggered: bottomTimer.restart() },
        Shortcut { key: "n";enabled: chat.shortcutsAllowed;onTriggered: chat.appRoot.nextConversation(chat.chatId) }
    ]
    function render(state) {
        if(mediaSheet)mediaSheet.render(state);
        chatTitle=state.chatTitle;
        if(headerRevision!==state.chatRevision){
            headerRevision=state.chatRevision;
            for(var c=0;c<state.chats.length;c++)if(state.chats[c].id===chat.chatId){
                var row=state.chats[c];
                chatAvatar=row.avatar||chatAvatar;
                direct=row.type==="oneOnOne";
                callUser=row.callUser||"";
            }
        }
        sending=state.sending;loading=state.loadingMessages;hasMore=state.messagesMore.length>0;statusText=state.status;
        if(revision!==state.messageRevision) {
            revision=state.messageRevision;
            var initial=!rows.length;
            var tail=state.messages.length?state.messages[state.messages.length-1]:null;
            if(tail&&latestId&&latestId!==tail.id&&!searching&&!onlySaved&&!mentionTarget){
                if(scrollState.atEnd&&!scrollState.scrolling)scrollPending=true;
                else if(!tail.mine)unseen++;
            }
            latestId=tail?tail.id:"";
            rows=state.messages;
            if(initial||scrollPending||searching)filterMessages();
            else renderDelay.restart();
            if(scrollPending && !mentionTarget && rows.length>0) { bottomTimer.restart();scrollPending=false; }
        }
    }
    function sent(ok,id,text) {
        if(ok && id===chatId) {
            chat.replyTo=null;
            chat.emojiOpen=false;
            if(draft.text.replace(/^\s+|\s+$/g, "")===text) draft.text="";
            flushDraft();scrollPending=true;bottomTimer.restart();
        }
    }
    function submitComposer() {
        if(chat.sending)return;
        if(draft.text.replace(/^\s+|\s+$/g,"").length>0){if(chat.replyTo)chat.appRoot.sendMessage(draft.text,chat.replyTo);else chat.appRoot.sendMessage(draft.text);}
        else {featureToast.body="Teams10 chưa hỗ trợ gửi ảnh; nhập văn bản để gửi tin nhắn.";featureToast.show();}
    }
    actionBarVisibility: ChromeVisibility.Hidden
    function requestBack() { if(chat.appRoot)chat.appRoot.pop(); }

    Container {
        background: chat.light?Color.create("#f6f6fa"):Color.create("#181818")
        horizontalAlignment: HorizontalAlignment.Fill
        verticalAlignment: VerticalAlignment.Fill
        leftPadding: 0;rightPadding: 0
        TeamsChatTopBar {
            title: chat.chatTitle;subtitle: chat.chatSubtitle;avatar: chat.chatAvatar
            onBackRequested: chat.requestBack()
            direct: chat.direct
            onCallRequested: {
                chat.pairedMode=false;
                chat.bridgeStatus="";
                chat.hasPicture=false;
                chat.videoMode=video;
                recipient.text=chat.callUser;
                callSheet.open();
                chat.emojiOpen=false;
            }
            onMoreRequested: chat.openActionMenu()
        }
        Container {
            visible: chat.searching
            horizontalAlignment: HorizontalAlignment.Fill
            layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
            TextField {
                id: messageSearch
                hintText: "Tên hoặc nội dung"
                layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                onTextChanging: searchTimer.restart()
            }
            Label { id: matchCount;verticalAlignment: VerticalAlignment.Center;textStyle.fontSize: FontSize.XSmall }
            Button {
                text: chat.onlySaved?"★":"☆";accessibility.name: "Chỉ tin đã lưu"
                preferredWidth: ui.du(8);minWidth: ui.du(8)
                onClicked: { chat.onlySaved=!chat.onlySaved;chat.filterMessages(); }
            }
            Button {
                text: "×";accessibility.name: "Đóng tìm kiếm"
                preferredWidth: ui.du(8);minWidth: ui.du(8)
                onClicked: chat.toggleSearch()
            }
        }
        Label { visible: chat.statusText.indexOf("Lỗi")!==-1||chat.statusText.indexOf("HTTP")!==-1||chat.statusText.indexOf("Chưa xác định")!==-1;text: chat.statusText;textFormat: TextFormat.Plain;multiline: true;textStyle { color: Color.create("#89adc2");fontSize: FontSize.XSmall } }
        ActivityIndicator { visible: chat.loading; running: visible; horizontalAlignment: HorizontalAlignment.Center }
        Label { visible: !!chat.mentionTarget&&chat.jumpIndex<0&&!chat.loading;text: "Chưa thấy lượt nhắc. Chọn ⋮ → Tin cũ hơn.";multiline: true }
        ListView {
            id: messageList
            property string target: chat.mentionTarget
            function showFiles(json){filesSheet.display(json);}
            function openLink(url){if(!teamsNet.openMicrosoft(url)){featureToast.body="Không mở được liên kết.";featureToast.show();}}
            property int fontChoice: chat.fontChoice
            property bool lightMode: chat.light
            function choose(item){chat.chooseMessage(item);}
            function zoomImage(url){fullImage.imageSource=url;viewer.open();}
            function loadImages(id) { if(chat.appRoot)chat.appRoot.loadMessageImages(id); }
            leftPadding: ui.du(1.5);rightPadding: ui.du(1.5)
            property real widthHint: listMeasure.layoutFrame.width>0?listMeasure.layoutFrame.width-ui.du(3):ui.du(75)
            horizontalAlignment: HorizontalAlignment.Fill
            attachedObjects: [
                LayoutUpdateHandler { id: listMeasure },
                ListScrollStateHandler { id: scrollState;onAtEndChanged: {if(atEnd)chat.unseen=0;} onAtBeginningChanged: { if(!chat.searching&&atBeginning&&scrolling&&!chat.loading&&!chat.scrollPending&&chat.hasMore)chat.appRoot.refreshMessages(true); } }
            ]
            layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            dataModel: ArrayDataModel { id: messageModel }
            listItemComponents: [ListItemComponent {
                type: ""
                CustomListItem {
                    id: messageRow
                    gestureHandlers: [LongPressHandler { onLongPressed: messageRow.ListItem.view.choose(ListItemData) }]
                    property real rowWidth: ListItem.view.widthHint
                    preferredWidth: rowWidth;minWidth: rowWidth;maxWidth: rowWidth
                    highlightAppearance: HighlightAppearance.None
                    dividerVisible: false
                    Container {
                    horizontalAlignment: HorizontalAlignment.Fill
                    Label {
                        visible: !!ListItemData.day
                        text: ListItemData.day||""
                        horizontalAlignment: HorizontalAlignment.Center
                        textStyle { fontSize: FontSize.XSmall;color: messageRow.ListItem.view.lightMode?Color.create("#54546a"):Color.create("#bebed8") }
                    }
                    topPadding: ui.du(0.7);bottomPadding: ui.du(0.7)
                    Container {
                        horizontalAlignment: ListItemData.mine?HorizontalAlignment.Right:HorizontalAlignment.Left
                        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                        Container {
                            visible: !ListItemData.mine;preferredWidth: ui.du(5.5);preferredHeight: ui.du(5.5);verticalAlignment: VerticalAlignment.Top;layout: DockLayout {}
                            ImageView { imageSource: ListItemData.avatar||"";horizontalAlignment: HorizontalAlignment.Fill;verticalAlignment: VerticalAlignment.Fill;scalingMethod: ScalingMethod.AspectFit }
                            Label { visible: String(ListItemData.avatar||"").indexOf("asset:///images/avatar-")===0;text: Teams.initial(ListItemData.sender);textFormat: TextFormat.Plain;horizontalAlignment: HorizontalAlignment.Center;verticalAlignment: VerticalAlignment.Center;textStyle { color: Color.White;fontSize: FontSize.Small } }
                        }
                        Container {
                            maxWidth: messageRow.rowWidth*0.82
                            leftPadding: ui.du(1.4);rightPadding: ui.du(1.4);topPadding: ui.du(1);bottomPadding: ui.du(1)
                            background: messageRow.ListItem.view.lightMode?(ListItemData.mine?Color.create("#dedfff"):Color.White):(ListItemData.mine?outgoing.imagePaint:incoming.imagePaint)
                            Label { visible: !ListItemData.mine;text: ListItemData.sender;textFormat: TextFormat.Plain;multiline: false;textStyle { color: messageRow.ListItem.view.lightMode?Color.create("#4445a0"):Color.create("#b9baff");fontSize: FontSize.Small;fontWeight: FontWeight.Bold } }
                            ReplyPreview {
                                preferredWidth: messageRow.rowWidth*0.70
                                light: messageRow.ListItem.view.lightMode
                                author: ListItemData.quoteName||""
                                portrait: ListItemData.quoteAvatar||""
                                excerpt: ListItemData.quoteText||""
                            }
                            MessageTable {
                                id: richBody
                                bodyText: String(ListItemData.text||"").indexOf("\t")>=0?ListItemData.text:""
                                viewport: Math.max(ui.du(15),messageRow.rowWidth*0.72-ui.du(3))
                                light: messageRow.ListItem.view.lightMode
                                fontChoice: messageRow.ListItem.view.fontChoice
                            }
                            Label { visible: text.length>0&&!richBody.visible;text: ListItemData.text;textFormat: TextFormat.Plain;multiline: true;textStyle { color: messageRow.ListItem.view.lightMode?Color.Black:Color.White;fontSize: messageRow.ListItem.view.fontChoice===0?FontSize.Small:messageRow.ListItem.view.fontChoice===2?FontSize.Large:FontSize.Medium } }
                            MessageImages {
                                imagesJson: ListItemData.imagesJson||"[]"
                                imageWidth: Math.max(ui.du(12),messageRow.rowWidth*0.72-ui.du(3))
                                onViewRequested: messageRow.ListItem.view.zoomImage(url)
                                onRetryRequested: messageRow.ListItem.view.loadImages(ListItemData.id)
                            }
                            Label { visible: messageRow.ListItem.view.target===ListItemData.id;text: "@ Nhắc tôi";textStyle.color: Color.create("#8586ee") }
                            ReactionBadges { summary: ListItemData.reactions||"";light: messageRow.ListItem.view.lightMode }
                            Button { visible: !!ListItemData.fileUrl;text: Teams.fileCaption(ListItemData.filesJson);onClicked: messageRow.ListItem.view.showFiles(ListItemData.filesJson) }
                            Label { text: (ListItemData.saved?"★ ":"")+(ListItemData.time?Teams.displayTime(ListItemData.time).slice(-5):"");textStyle { color: messageRow.ListItem.view.lightMode?Color.create("#565670"):Color.create("#d1d1dc");fontSize: FontSize.XSmall }horizontalAlignment: HorizontalAlignment.Right }
                            attachedObjects: [
                                ImagePaintDefinition { id: incoming;imageSource: "asset:///images/bubble.png";repeatPattern: RepeatPattern.Fill },
                                ImagePaintDefinition { id: outgoing;imageSource: "asset:///images/bubble-own.png";repeatPattern: RepeatPattern.Fill }
                            ]
                        }
                    }
                    }
                }
            }]
        }
        Button {
            visible: !scrollState.atEnd && !chat.searching && chat.rows.length>0
            text: chat.unseen?"↓ Có tin mới":"↓ Tin mới nhất"
            horizontalAlignment: HorizontalAlignment.Center
            onClicked: bottomTimer.restart()
        }
        Container {
            visible: !!chat.replyTo
            layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
            ReplyPreview {
                layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                light: chat.light
                author: chat.replyTo?chat.replyTo.sender:""
                portrait: chat.replyTo?chat.replyTo.avatar||"":""
                excerpt: chat.replyTo?chat.replyTo.text||chat.replyTo.fileName||"[Ảnh]":""
            }
            Button { text: "Hủy";preferredWidth: ui.du(11);enabled: !chat.sending;onClicked: chat.replyTo=null }
        }
        TeamsEmojiTray { visible: chat.emojiOpen;onPicked: { draft.text+=value;draft.requestFocus(); } }
        Container {
            horizontalAlignment: HorizontalAlignment.Fill
            preferredHeight: ui.du(10);minHeight: ui.du(10);maxHeight: ui.du(10)
            leftPadding: ui.du(1);rightPadding: ui.du(1);topPadding: ui.du(0.5);bottomPadding: ui.du(0.5)
            layout: DockLayout {}
            RoundPlate { tone: "chat";fallbackHeight: ui.du(9) }
            Container {
                horizontalAlignment: HorizontalAlignment.Fill
                verticalAlignment: VerticalAlignment.Center
                leftPadding: ui.du(0.7);rightPadding: ui.du(0.7)
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                ChatIconButton { icon: chat.emojiOpen?"keyboard":"emoji";hint: "Emoji";muted: true;onClicked: chat.emojiOpen=!chat.emojiOpen }
                TextArea {
                    onTextChanging: { if(chat.draftReady)draftTimer.restart(); }
                    property bool shiftDown: false
                    keyListeners: [KeyListener {
                        onKeyPressed: draft.shiftDown=event.shiftPressed
                        onKeyReleased: draft.shiftDown=false
                    }]
                    input {
                        submitKey: SubmitKey.Send
                        onSubmitted: {
                            if(draft.shiftDown)draft.text+="\n";
                            else if(draft.text.replace(/\s/g,"").length)chat.submitComposer();
                        }
                    }
                    id: draft;hintText: "Nhập tin nhắn…";backgroundVisible: false
                    preferredHeight: ui.du(7);maxHeight: ui.du(7);minHeight: ui.du(7)
                    enabled: !chat.sending
                    verticalAlignment: VerticalAlignment.Center
                    preferredWidth: 0;minWidth: 0
                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                    textStyle { color: Color.White;fontSize: chat.fontChoice===2?FontSize.Large:chat.fontChoice===0?FontSize.Small:FontSize.Medium }
                }
                ChatIconButton { icon: "attach";hint: "Đính kèm";onClicked: chat.attachments() }
                ChatIconButton {
                    icon: draft.text.replace(/^\s+|\s+$/g,"").length>0?"send":"camera"
                    hint: draft.text.replace(/^\s+|\s+$/g,"").length>0?"Gửi tin nhắn":"Ảnh"
                    surface: true;accent: true;enabled: !chat.sending
                    onClicked: { if(/\S/.test(draft.text))chat.submitComposer();else chat.attachments(); }
                }
            }
        }
    }
    actions: [
        ActionItem { title: "Tìm và xem tin đã lưu";onTriggered: chat.toggleSearch() },
        ActionItem { title: chat.appRoot && chat.appRoot.pins["$"+chat.chatId]?"Bỏ ghim":"Ghim trò chuyện";onTriggered: chat.pin() },
        ActionItem { title: "Làm mới tin nhắn";onTriggered: chat.appRoot.refreshMessages(false) },
        ActionItem { title: "Đánh dấu đã đọc trên Teams";onTriggered: Teams.controller().markRead() },
        ActionItem { title: "Tin cũ hơn";enabled: chat.hasMore;onTriggered: chat.appRoot.refreshMessages(true) }
    ]
    attachedObjects: [
        ComponentDefinition { id: mediaDef;source: "asset:///AttachmentSheet.qml" },
        Timer { id: jumpTimer;interval: 55;onTriggered: {if(chat.jumpIndex>=0)messageList.scrollToItem([chat.jumpIndex],ScrollAnimation.None);} },
        Timer { id: renderDelay;interval: 45;onTriggered: chat.filterMessages() },
        Timer { id: draftTimer;interval: 350;repeat: false;onTriggered: chat.flushDraft() },
        Timer { id: searchTimer;interval: 140;repeat: false;onTriggered: chat.filterMessages() },
        Sheet {
            id: filesSheet
            property variant links: []
            property int pos: 0
            property variant entry: links[pos]||{name:"",url:""}
            function display(json){
                var data=JSON.parse(json||"[]");
                if(data.length){pos=0;links=data;open();}
            }
            Page {
                titleBar: TitleBar { title: "Tệp đính kèm";dismissAction: ActionItem { title: "Đóng";onTriggered: filesSheet.close() } }
                ScrollView {
                    Container {
                        leftPadding: ui.du(2);rightPadding: ui.du(2);topPadding: ui.du(2)
                        Label { text: (filesSheet.pos+1)+" / "+filesSheet.links.length }
                        Label { text: filesSheet.entry.name;multiline: true;textFormat: TextFormat.Plain;textStyle.fontWeight: FontWeight.Bold }
                        Container {
                            visible: filesSheet.links.length>1
                            layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                            Button { text: "Trước";enabled: filesSheet.pos>0;onClicked: filesSheet.pos-- }
                            Button { text: "Tiếp";enabled: filesSheet.pos+1<filesSheet.links.length;onClicked: filesSheet.pos++ }
                        }
                        Button { text: "Mở bản web";onClicked: messageList.openLink(filesSheet.entry.url) }
                        Button { text: "Tải về";visible: Teams.downloadLink(filesSheet.entry.url)!=="";onClicked: messageList.openLink(Teams.downloadLink(filesSheet.entry.url)) }
                        Button {
                            text: "Sao chép liên kết"
                            onClicked: {featureToast.body=teamsNet.copyMessage(filesSheet.entry.url)?"Đã sao chép":"Không sao chép được";featureToast.show();}
                        }
                        Label { text: "Nếu chưa xem được, hãy đăng nhập đúng tài khoản Microsoft trên trình duyệt.";multiline: true }
                    }
                }
            }
        },
        Sheet {
            id: actionsSheet
            Page {
                titleBar: TitleBar { title: "Tin nhắn";dismissAction: ActionItem { title: "Đóng";onTriggered: actionsSheet.close() } }
                ScrollView {
                    Container {
                        horizontalAlignment: HorizontalAlignment.Fill
                        leftPadding: ui.du(2);rightPadding: ui.du(2);topPadding: ui.du(2)
                        Label { text: chat.selectedMessage?chat.selectedMessage.sender:"";textFormat: TextFormat.Plain;textStyle.fontWeight: FontWeight.Bold }
                        Label { text: chat.selectedMessage?chat.selectedMessage.text.slice(0,160):"";textFormat: TextFormat.Plain;multiline: true }
                        CheckBox { id: removeCheck;text: "Gỡ cảm xúc đã chọn" }
                        Container { layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                            ChatIconButton { icon: "asset:///images/emoji-mini/1f44d.png";hint: "Thích";size: ui.du(10);onClicked: chat.reaction("👍") }
                            ChatIconButton { icon: "asset:///images/emoji-mini/2764.png";hint: "Yêu thích";size: ui.du(10);onClicked: chat.reaction("❤️") }
                            ChatIconButton { icon: "asset:///images/emoji-mini/1f602.png";hint: "Cười";size: ui.du(10);onClicked: chat.reaction("😂") }
                        }
                        Container { layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                            ChatIconButton { icon: "asset:///images/emoji-mini/1f631.png";hint: "Ngạc nhiên";size: ui.du(10);onClicked: chat.reaction("😮") }
                            ChatIconButton { icon: "asset:///images/emoji-mini/1f622.png";hint: "Buồn";size: ui.du(10);onClicked: chat.reaction("😢") }
                            ChatIconButton { icon: "asset:///images/emoji-mini/1f621.png";hint: "Giận";size: ui.du(10);onClicked: chat.reaction("😡") }
                        }
                        Button {
                            text: "Sao chép";horizontalAlignment: HorizontalAlignment.Fill
                            enabled: chat.selectedMessage && chat.selectedMessage.text.length>0
                            onClicked: {
                                featureToast.body=teamsNet.copyMessage(chat.selectedMessage.text)?"Đã sao chép":"Không sao chép được";
                                featureToast.show();actionsSheet.close();
                            }
                        }
                        Button {
                            text: "Trả lời bằng trích dẫn";horizontalAlignment: HorizontalAlignment.Fill
                            enabled: chat.selectedMessage && !chat.sending
                            onClicked: chat.reply()
                        }
                        Button {
                            text: "Chuyển tiếp văn bản";horizontalAlignment: HorizontalAlignment.Fill
                            enabled: chat.selectedMessage && chat.selectedMessage.text.length>0 && !chat.sending
                            onClicked: { actionsSheet.forwarding=true;actionsSheet.close(); }
                        }
                        Button {
                            text: chat.selectedMessage && chat.selectedMessage.saved?"Bỏ lưu":"Lưu tin yêu thích"
                            horizontalAlignment: HorizontalAlignment.Fill
                            onClicked: {
                                var items=Teams.controller().toggleSaved(chat.chatId,chat.selectedMessage);
                                if(!items){featureToast.body="Không lưu được. Kiểm tra bộ nhớ.";featureToast.show();return;}
                                chat.saved=items;
                                chat.filterMessages();actionsSheet.close();
                            }
                        }
                    }
                }
            }
            property bool forwarding: false
            onClosed: {
                if(forwarding && chat.selectedMessage && chat.appRoot.authenticated)
                    chat.appRoot.forwardText(chat.selectedMessage.text);
                forwarding=false;chat.selectedMessage=null;
            }
        },
        Sheet {
            id: viewer
            Page {
                titleBar: TitleBar { title: "Ảnh";acceptAction: ActionItem { title: "Lưu ảnh";onTriggered: {featureToast.body=teamsNet.savePhoto(fullImage.imageSource.toString())?"Đã lưu vào Ảnh.":"Không lưu được ảnh.";featureToast.show();} } dismissAction: ActionItem { title: "Đóng";onTriggered: viewer.close() } }
                ScrollView {
                    id: zoom
                    scrollViewProperties {
                        scrollMode: ScrollMode.Both
                        pinchToZoomEnabled: true
                        minContentScale: 1
                        maxContentScale: 5
                    }
                    attachedObjects: [LayoutUpdateHandler { id: viewBounds }]
                    ImageView {
                        id: fullImage
                        preferredWidth: viewBounds.layoutFrame.width
                        preferredHeight: viewBounds.layoutFrame.height
                        scalingMethod: ScalingMethod.AspectFit
                    }
                }
            }
            onClosed: { fullImage.imageSource="";zoom.zoomToPoint(0,0,1,ScrollAnimation.None); }
        },
        Sheet {
            id: callSheet
            Page {
                titleBar: TitleBar {
                    title: chat.videoMode?"Gọi video":"Gọi thoại"
                    dismissAction: ActionItem { title: "Đóng";onTriggered: { callMedia.stop();callSheet.close(); } }
                }
                ScrollView {
                    Container {
                        horizontalAlignment: HorizontalAlignment.Fill
                        leftPadding: ui.du(2);rightPadding: ui.du(2);topPadding: ui.du(1)
                        Label { text: chat.chatTitle;textFormat: TextFormat.Plain;textStyle.fontWeight: FontWeight.Bold }
                        Button {
                            visible: !callMedia.active
                            text: chat.pairedMode?"Dùng mã QR hoặc liên kết":"Kết nối Teams trên Linux"
                            onClicked: { chat.pairedMode=!chat.pairedMode;qrImage.visible=false; }
                        }
                        Label {
                            visible: !callMedia.active
                            text: chat.pairedMode?"Thử nghiệm • Chạy teams_bridge.py trên máy Linux cùng mạng. Kiểm tra UPN trước khi kết nối.":"Quét mã bằng điện thoại có Teams để xác nhận cuộc gọi."
                            multiline: true;textStyle.fontSize: FontSize.Small
                        }
                        TextField {
                            id: recipient
                            enabled: !callMedia.active
                            hintText: "Tài khoản Teams (UPN)"
                            onTextChanging: qrImage.visible=false
                        }
                        Container {
                            visible: chat.pairedMode
                            horizontalAlignment: HorizontalAlignment.Fill
                            Container {
                                visible: !callMedia.active
                                TextField { id: pcIp;hintText: "IPv4 máy Linux";maximumLength: 15 }
                                TextField { id: pcKey;hintText: "Mã ghép nối";inputMode: TextFieldInputMode.Password;maximumLength: 32 }
                                Button {
                                    text: chat.videoMode?"Kết nối micro và camera":"Kết nối micro"
                                    enabled: chat.direct && pcIp.text.length>0 && pcKey.text.length===32 && Teams.callLink(recipient.text,chat.videoMode).length>0
                                    onClicked: {
                                        chat.hasPicture=false;
                                        callMedia.begin(pcIp.text,pcKey.text,Teams.callLink(recipient.text,chat.videoMode),chat.videoMode);
                                        pcKey.text="";
                                    }
                                }
                            }
                            Button {
                                visible: callMedia.active
                                text: "Ngắt thiết bị"
                                onClicked: callMedia.stop()
                            }
                            Label {
                                visible: chat.bridgeStatus.length>0
                                text: chat.bridgeStatus
                                multiline: true;textStyle.fontSize: FontSize.Small
                            }
                            ImageView {
                                id: remoteVideo
                                visible: callMedia.active && chat.videoMode && chat.hasPicture
                                horizontalAlignment: HorizontalAlignment.Center
                                preferredWidth: ui.du(48);preferredHeight: ui.du(36)
                                scalingMethod: ScalingMethod.AspectFit
                            }
                            Label {
                                visible: callMedia.active
                                text: "Kết thúc cuộc gọi trong Teams trên máy tính. Thu nhỏ Teams10 sẽ ngắt thiết bị."
                                multiline: true;textStyle.fontSize: FontSize.Small
                            }
                        }
                        Container {
                            visible: !chat.pairedMode
                            layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                            Button {
                                text: "Tạo mã QR"
                                enabled: chat.direct && Teams.callLink(recipient.text,chat.videoMode).length>0
                                onClicked: {
                                    var imageData=teamsCalls.qr(Teams.callLink(recipient.text,chat.videoMode));
                                    if(imageData) {
                                        qrImage.image=imageData;
                                        qrImage.visible=true;
                                    } else {
                                        featureToast.body="Không tạo được mã QR. Hãy sao chép liên kết.";
                                        featureToast.show();
                                    }
                                }
                            }
                            Button {
                                text: "Chép liên kết"
                                enabled: chat.direct && Teams.callLink(recipient.text,chat.videoMode).length>0
                                onClicked: {
                                    var ok=teamsCalls.copyLink(Teams.callLink(recipient.text,chat.videoMode));
                                    featureToast.body=ok?"Đã sao chép liên kết Teams.":"Không sao chép được liên kết.";
                                    featureToast.show();
                                }
                            }
                        }
                        ImageView {
                            id: qrImage
                            visible: false
                            horizontalAlignment: HorizontalAlignment.Center
                            preferredWidth: ui.du(36);preferredHeight: ui.du(36)
                            scalingMethod: ScalingMethod.AspectFit
                        }
                    }
                }
            }
            onClosed: { callMedia.stop();pcKey.text="";qrImage.visible=false;recipient.text="";chat.hasPicture=false; }
        },
        Connections {
            target: callMedia
            onNotice: chat.bridgeStatus=message
            onPicture: {
                if(chat.pairedMode && callMedia.active) {
                    remoteVideo.image=image;
                    chat.hasPicture=true;
                }
            }
        },
        SystemToast { id: featureToast },Timer {
        id: bottomTimer
        interval: 25
        repeat: false
        onTriggered: messageList.scrollToPosition(ScrollPosition.End,ScrollAnimation.None)
    }]
}
