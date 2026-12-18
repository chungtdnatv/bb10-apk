import bb.cascades 1.4
import bb.system 1.0
import QtQuick 1.0
import "TeamsCore.js" as Teams
import "TeamsDirectory.js" as Directory

NavigationPane {
    id: root
    property bool light: false
    property int fontChoice: 1
    property bool previewCover: false
    property int filteredCount: 0
    property int unreadCount: 0
    property string coverLine: ""
    property string sessionUser: ""
    property string forwarding: ""
    property int mode: 0
    property variant pins: ({})
    function options(state) {
        var key=authenticated && state.profile ? (state.profile.tenantId||"")+"|"+state.profile.id : "";
        if(key===sessionUser)return;
        sessionUser=key;
        forwarding="";nextRow=null;mode=0;filters.selectedIndex=0;
        var api=Teams.controller();
        pins=key?api.local("pins",{}):{};
        light=key?api.local("light",false):false;
        fontChoice=key?api.local("font",1):1;
        previewCover=key?api.local("cover",false):false;
        applyStyle();
    }
    function applyStyle(){
        Application.themeSupport.setVisualStyle(light?VisualStyle.Bright:VisualStyle.Dark);
    }
    function togglePin(id) {
        pins=Teams.controller().toggle("pins",id);chatsDirty=true;
        rebuildChats();
    }
    property variant nextRow: null
    function nextConversation(id){
        var list=Teams.chatResults(chatRows,pins,mode,searchQuery);
        if(list.length<2)return;
        for(var i=0;i<list.length;i++)if(list[i].id===id){
            nextRow=list[(i+1)%list.length];
            pop();return;
        }
    }
    function forwardText(text) {
        forwarding=text;
        selectedTab=0;chatsDirty=true;mode=0;filters.selectedIndex=0;
        searchQuery="";chatSearch.text="";rebuildChats();
        pop();
    }
    function savePreference(key,value){ if(Teams.controller())Teams.controller().store(key,value); }
    property variant activeChat: null
    property variant updater: typeof ota!=="undefined"?ota:null
    property bool hasUpdate: updater!==null && updater.available
    function showUpdates() {
        startupUpdate.stop();
        otaSheet.open();
    }
    property bool foreground: true
    onForegroundChanged: { if(!root.foreground){if(root.authenticated)teamsNet.wakeBackground();callMedia.stop();if(activeChat){activeChat.flushDraft();activeChat.suspendMedia();}} }
    onAuthenticatedChanged: { if(!root.authenticated)callMedia.stop(); }
    property bool authenticated: false
    property bool waiting: false
    property bool loginAttempted: false
    property bool loginBusy: false
    property int selectedTab: 0
    property variant chatRows: []
    property string searchQuery: ""
    property bool waitingSession: false
    property int reconnectDelay: 0
    property bool recovering: false
    property int chatCount: 0
    property bool loadingChats: false
    property string userName: ""
    property string userMail: ""
    property string statusText: "Đang chuẩn bị Teams10…"
    property string loginCode: ""
    property string chatsMore: ""
    property int revision: -1
    property int tagCount: 0
    property bool chatsDirty: true
    property bool contactsDirty: true
    property variant shownChats: []
    property variant shownContacts: []
    property variant sparePage: null
    property double officeLoaded: 0
    peekEnabled: false
    backButtonsVisible: false
    function render(state) {
        if(state.phase!=="signedOut")loginAttempted=true;
        authenticated=state.phase==="ready";
        waiting=state.phase==="waiting";
        reconnectDelay=state.retryMs||0;
        waitingSession=state.phase==="waitingSession";
        loginBusy=waitingSession || state.phase==="requesting" || state.phase==="waiting" || state.phase==="loadingProfile" || state.phase==="connecting";
        loadingChats=state.loadingChats;chatCount=state.chats.length;
        userName=state.profile ? state.profile.displayName : "";
        userMail=state.profile ? (state.profile.mail || state.profile.userPrincipalName || "") : "";
        statusText=state.status;
        loginCode=state.code;
        chatsMore=state.chatsMore;
        root.options(state);
        tagCount=state.tagCount;
        if(selectedTab===3||!authenticated)mentions.render(state);
        if(selectedTab===4||!authenticated)office.render(state);
        if(revision!==state.chatRevision) {
            revision=state.chatRevision;chatRows=state.chats;
            chatsDirty=true;contactsDirty=true;
            updateCover();
            if(!authenticated){
                shownChats=[];shownContacts=[];chatsModel.clear();contactsModel.clear();
                officeLoaded=0;filteredCount=0;
            }else if(!activeChat)rebuildChats();
        }
        if(authenticated)pendingTimer.restart();
        if(activeChat && state.chatId===activeChat.chatId) activeChat.render(state);
    }
    onPopTransitionEnded: {
        if (page && page===root.activeChat) {
            page.flushDraft();root.activeChat=null;
            Teams.controller().closeChat();
            page.destroy();
            rebuildChats();
            if(nextRow){var next=nextRow;nextRow=null;root.openChat(next);}
        }
    }
    function refreshMessages(more) { if (Teams.controller()) Teams.controller().refreshMessages(more); }
    function sendMessage(text,ref) { if (Teams.controller()) Teams.controller().sendMessage(text,null,ref); }
    function loadMessageImages(id) { if (Teams.controller()) Teams.controller().loadMessageImages(id); }
    function initializeService() {
        if (Teams.controller()) return true;
        try {
            root.statusText="Đang khởi tạo đăng nhập…";
            teamsNet.recordEvent("controller-start");
        Teams.initialize({
            enrichProfiles:true,
            trace:function(event){teamsNet.recordEvent(event);},
            photosEnabled:function(){return teamsNet.photosEnabled();},
            releaseSession:function(){teamsNet.releaseSession();},
            loadSession:function(){return teamsNet.loadSession();},
            saveSession:function(json){return teamsNet.saveSession(json);},
            clearSession:function(){return teamsNet.clearSession();},
            primeHistory:true,
            startBackground:function(){teamsNet.startBackground();},
            cachedAvatar:function(url){return teamsNet.cachedAvatar(url);},
            cachedChatImage:function(account,url){return teamsNet.cachedChatImage(account,url);},
            sendImage:function(id,url,account,token,original){teamsNet.requestChatImage(id,url,account,token,original);},
            avatar:function(name,id){return teamsNet.avatar(name,id);},
            isForeground:function(){return root.foreground;},
            observeChat:function(account,chat,visible){return teamsNet.observeChat(account,chat,visible);},
            markChatRead:function(account,id,through){teamsNet.markChatRead(account,id,through);},
            now:function(){return new Date().getTime();},
            decodeBase64Url:function(part){return teamsNet.decodeBase64Url(part);},
            dropFile:function(){teamsNet.dropFile();},
            send:function(id,method,url,body,headers){teamsNet.request(id,method,url,body,headers);},
            changed:function(state){root.render(state);},
            pollAfter:function(ms){loginTimer.interval=ms;loginTimer.restart();},
            cancelPoll:function(){loginTimer.stop();},
            abortAll:function(){teamsNet.abortAll();},
            saveConfig:function(client,tenant){teamsNet.saveConfig(client,tenant);},
            loadCache:function(account,resource){return teamsNet.loadCache(account,resource);},
            saveCache:function(account,resource,data){return teamsNet.saveCache(account,resource,data);},
            sent:function(ok,id,text){if(root.activeChat) root.activeChat.sent(ok,id,text);}
        });
            if (!Teams.controller() || typeof Teams.controller().startLogin!=="function") throw new Error("Bộ điều khiển đăng nhập chưa sẵn sàng");
            root.render(Teams.controller().state);
            teamsNet.recordEvent("controller-ready");
            root.recovering=teamsNet.recoveryMode();
            var started=Teams.controller().restoreSession();
            if(root.recovering&&!started&&!root.statusText){
                root.loginAttempted=true;root.statusText="Không có phiên Microsoft đã lưu.";
            }
            return true;
        } catch (e) {
            Teams.releaseController();
            root.loginBusy=false;root.loginAttempted=true;
            root.statusText="Không khởi tạo được đăng nhập: "+String(e)+". Hãy thử đăng nhập lại.";
            teamsNet.recordEvent("controller-error");
            return false;
        }
    }
    function beginLogin() {
        root.loginAttempted=true;
        root.statusText="Đã nhận thao tác đăng nhập…";
        teamsNet.recordEvent("login-tapped");
        if (!root.initializeService()) return;
        try {
            Teams.controller().startLogin("");
        } catch (e) {
            root.loginBusy=false;
            root.statusText="Lỗi khi bắt đầu đăng nhập: "+String(e);
            teamsNet.recordEvent("login-error");
        }
    }
    onCreationCompleted: {

        Application.cover=activeCover;applyStyle();bootstrapTimer.start();
    }

    function updateCover() {
        var count=0,first="";
        for(var z=0;z<chatRows.length;z++)if(chatRows[z].unread){
            count++;
            if(!first)first=chatRows[z].title+" · "+chatRows[z].preview;
        }
        unreadCount=count;coverLine=first.slice(0,120);
    }
    function rebuildChats() {
        searchDelay.stop();
        if(activeChat||!authenticated||selectedTab>1)return;
        if(selectedTab===1){
            if(contactsDirty){
                shownContacts=Teams.syncRows(contactsModel,shownContacts,Directory.entries(chatRows,searchQuery));
                contactsDirty=false;
            }
            filteredCount=shownContacts.length;
        }else{
            if(chatsDirty){
                shownChats=Teams.syncRows(chatsModel,shownChats,Teams.chatResults(chatRows,pins,mode,searchQuery));
                chatsDirty=false;
            }
            filteredCount=shownChats.length;
        }
    }
    onSelectedTabChanged: {
        if(searchQuery){chatsDirty=true;contactsDirty=true;searchQuery="";chatSearch.text="";}
        if(!authenticated)return;
        if(selectedTab<2)rebuildChats();
        else if(selectedTab===3)mentions.render(Teams.controller().state);
        else if(selectedTab===4){
            office.render(Teams.controller().state);
            var now=new Date().getTime();
            if(office.section!=="new"&&!office.busy&&now-officeLoaded>60000){
                officeLoaded=now;
                office.browse(office.section,office.team,office.channel,office.heading);
            }
        }
    }
    function openMention(id,title,mid) {
        var item={id:id,title:title};
        for(var i=0;i<chatRows.length;i++)if(chatRows[i].id===id)item=chatRows[i];
        openChat(item,false,mid);
    }
    function openChat(item,explicitChoice,mid) {
        if(root.activeChat||!root.authenticated)return;
        var page=sparePage||chatDef.createObject();sparePage=null;if(!page)return;
        page.direct=item.type==="oneOnOne";page.callUser=item.callUser||"";
        page.appRoot=root;page.chatId=item.id;page.chatTitle=item.title;page.chatAvatar=item.avatar||"";page.chatSubtitle=item.type==="group"?"Nhóm Teams":"Trò chuyện Teams";
        page.mentionTarget=mid||"";
        page.restoreDraft(explicitChoice?root.forwarding:"");
        if(explicitChoice)root.forwarding="";
        root.activeChat=page;root.push(page);Teams.controller().openChat(item);
    }
    function openPending() {
        if(!authenticated)return;var id=teamsNet.pendingChat();if(!id)return;
        if(activeChat){
            if(activeChat.chatId===id){teamsNet.clearPendingChat();Teams.controller().refreshMessages(false);return;}
            root.pop();return;
        }
        for(var i=0;i<chatRows.length;i++)if(chatRows[i].id===id){
            teamsNet.clearPendingChat();openChat(chatRows[i]);return;
        }
        teamsNet.clearPendingChat();openChat({id:id,title:"Hội thoại Teams"});
    }

    Page {
        shortcuts: [Shortcut { key: "s";enabled: root.authenticated && !root.activeChat && !chatSearch.focused && root.selectedTab<2;onTriggered: chatSearch.requestFocus() }]
        actionBarVisibility: ChromeVisibility.Hidden
        Container {
            background: root.light?Color.White:Color.create("#181818")
            horizontalAlignment: HorizontalAlignment.Fill
            verticalAlignment: VerticalAlignment.Fill
            bottomPadding: ui.du(1)
            layout: DockLayout {}
            Container {
                horizontalAlignment: HorizontalAlignment.Fill
                verticalAlignment: VerticalAlignment.Fill
                leftPadding: ui.du(2);rightPadding: ui.du(2);topPadding: ui.du(1)
                bottomPadding: root.authenticated?ui.du(12):0
                layout: DockLayout {}
                Container {
                    visible: !root.authenticated
                    verticalAlignment: VerticalAlignment.Fill
                    horizontalAlignment: HorizontalAlignment.Fill
                    layout: DockLayout {}
                    Container {
                        horizontalAlignment: HorizontalAlignment.Fill
                        verticalAlignment: VerticalAlignment.Center
                        leftPadding: ui.du(3);rightPadding: ui.du(3)
                        Button { text: "Đăng nhập bằng code";horizontalAlignment: HorizontalAlignment.Fill;enabled: !root.loginBusy;onClicked: root.beginLogin() }
                        Button {
                            visible: root.updater!==null && !root.loginBusy && !root.waiting
                            horizontalAlignment: HorizontalAlignment.Fill
                            text: root.hasUpdate?"Cập nhật Teams10 "+root.updater.latestVersion:"Kiểm tra cập nhật"
                            onClicked: root.showUpdates()
                        }
                        ActivityIndicator { visible: root.loginBusy;running: visible;horizontalAlignment: HorizontalAlignment.Center }
                        Label { visible: root.waiting;text: "microsoft.com/devicelogin";horizontalAlignment: HorizontalAlignment.Center;textStyle { color: Color.White;fontSize: FontSize.Large } }
                        Label { visible: root.waiting;text: root.loginCode;textFormat: TextFormat.Plain;horizontalAlignment: HorizontalAlignment.Center;textStyle { color: Color.create("#a6a7ff");fontSize: FontSize.XXLarge;fontWeight: FontWeight.Bold } }
                        Label { visible: root.loginAttempted&&root.statusText.length>0;text: root.statusText;textFormat: TextFormat.Plain;multiline: true;textStyle { color: Color.create("#a9c9db");fontSize: FontSize.Small } }
                    }
                }
                Container {
                    visible: root.authenticated&&root.selectedTab<2
                    verticalAlignment: VerticalAlignment.Fill
                    horizontalAlignment: HorizontalAlignment.Fill
                    Button {
                        visible: root.hasUpdate
                        horizontalAlignment: HorizontalAlignment.Fill
                        text: root.hasUpdate?"Có Teams10 "+root.updater.latestVersion+" · Xem cập nhật":""
                        onClicked: root.showUpdates()
                    }
                    Button {
                        visible: root.forwarding.length>0
                        text: "Chọn nơi chuyển tiếp · Hủy"
                        horizontalAlignment: HorizontalAlignment.Fill
                        onClicked: root.forwarding=""
                    }
                    SegmentedControl {
                        id: filters
                        visible: root.selectedTab===0
                        options: [
                            Option { text: "Tất cả";selected: true },
                            Option { text: "Chưa đọc" },
                            Option { text: "Nhóm" },
                            Option { text: "Đã ghim" }
                        ]
                        onSelectedIndexChanged: { if(selectedIndex>=0 && root.mode!==selectedIndex){root.mode=selectedIndex;root.chatsDirty=true;root.rebuildChats();} }
                    }
                    TextField { id: chatSearch;hintText: root.selectedTab===1?"Tìm liên lạc và nhóm":"Tìm kiếm cuộc trò chuyện"; onTextChanging: {if(root.searchQuery!==text){root.searchQuery=text;root.contactsDirty=true;root.chatsDirty=true;searchDelay.restart();}} }
                    Label { visible: root.statusText.indexOf("HTTP")!==-1||root.statusText.indexOf("Lỗi")!==-1;text: root.statusText;textFormat: TextFormat.Plain;multiline: true;textStyle { color: Color.create("#86a7bb");fontSize: FontSize.XSmall } }
                    ActivityIndicator { running: root.loadingChats; visible: running; horizontalAlignment: HorizontalAlignment.Center }
                    Label {
                        visible: !root.loadingChats && root.filteredCount===0
                        horizontalAlignment: HorizontalAlignment.Center
                        text: root.searchQuery?"Không có kết quả":root.selectedTab===0 && root.mode===1?"Đã đọc hết tin nhắn":root.selectedTab===0 && root.mode===3?"Mở chat → ⋮ → Ghim trò chuyện":"Chưa có hội thoại"
                        multiline: true;textStyle.fontSize: FontSize.Small
                    }
                    ListView {
                        property bool lightMode: root.light
                        property int fontChoice: root.fontChoice
                        property bool directoryMode: root.selectedTab===1
                        layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                        dataModel: root.selectedTab===1?contactsModel:chatsModel
                        listItemComponents: [ListItemComponent {
                            type: ""
                            Container {
                                id: chatRow
                                property bool directoryMode: ListItem.view.directoryMode
                                property bool lightMode: ListItem.view.lightMode
                                background: chatRow.lightMode?Color.White:Color.create("#181818")
                                horizontalAlignment: HorizontalAlignment.Fill
                                topPadding: ui.du(1.5);bottomPadding: ui.du(1.5)
                                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                                Container {
                                    preferredWidth: ui.du(7.5);preferredHeight: ui.du(7.5);verticalAlignment: VerticalAlignment.Center
                                    layout: DockLayout {}
                                    ImageView { imageSource: ListItemData.avatar||"";horizontalAlignment: HorizontalAlignment.Fill;verticalAlignment: VerticalAlignment.Fill;scalingMethod: ScalingMethod.AspectFit }
                                    Label { visible: String(ListItemData.avatar||"").indexOf("asset:///images/avatar-")===0;text: Teams.initial(ListItemData.title);textFormat: TextFormat.Plain;horizontalAlignment: HorizontalAlignment.Center;verticalAlignment: VerticalAlignment.Center;textStyle { color: Color.White;fontSize: FontSize.XLarge;fontWeight: FontWeight.Bold } }
                                }
                                Container {
                                    leftPadding: ui.du(1.5)
                                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                                    Container {
                                        layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                                        Label { text: (ListItemData.pinned?"★ ":"")+(ListItemData.unread?"● ":"")+ListItemData.title; textFormat: TextFormat.Plain; layoutProperties: StackLayoutProperties { spaceQuota: 1 } textStyle { color: chatRow.lightMode?Color.Black:Color.White; fontSize: FontSize.Large; fontWeight: FontWeight.Bold } }
                                        Label { visible: !chatRow.directoryMode;text: ListItemData.time?Teams.displayTime(ListItemData.time):""; textStyle { color: chatRow.lightMode?Color.create("#555555"):Color.create("#adadad"); fontSize: FontSize.XSmall } }
                                    }
                                    Label { visible: chatRow.directoryMode;text: ListItemData.directoryLabel||"";textStyle { color: chatRow.lightMode?Color.create("#484848"):Color.create("#c8c8c8");fontSize: FontSize.Small } }
                                    Label { visible: !chatRow.directoryMode;text: ListItemData.preview||"Chạm để đọc tin nhắn"; textFormat: TextFormat.Plain; multiline: false; textStyle { color: chatRow.lightMode?Color.create("#484848"):Color.create("#c8c8c8"); fontSize: chatRow.ListItem.view.fontChoice===2?FontSize.Medium:FontSize.Small } }
                                }
                            }
                        }]
                        onTriggered: root.openChat(dataModel.data(indexPath),true)
                    }
                }
                OfficePane { id: mentions;owner: root;tagsOnly: true;visible: root.authenticated&&root.selectedTab===3 }
                OfficePane { id: office;owner: root;visible: root.authenticated&&root.selectedTab===4 }
                TeamsProfile {
                    owner: root
                    visible: root.authenticated&&root.selectedTab===2
                    displayName: root.userName;email: root.userMail
                    avatar: root.userName?teamsNet.avatar(root.userName,root.userMail):""
                    version: typeof ota!=="undefined"?ota.currentVersion:""
                    conversationCount: root.chatCount;refreshing: root.loadingChats
                    onUpdateRequested: root.showUpdates()
                    onRefreshRequested: { if(Teams.controller())Teams.controller().refreshChats(); }
                    onAboutRequested: setupSheet.open()
                    onLogoutRequested: logoutDialog.show()
                }

            }
            TeamsNavigation {
                tagCount: root.tagCount
                light: root.light
                visible: root.authenticated
                verticalAlignment: VerticalAlignment.Bottom
                selectedIndex: root.selectedTab
                onSectionSelected: root.selectedTab=index
            }
        }
    }
    attachedObjects: [
        SceneCover {
            id: activeCover
            content: Container {
                background: Color.create("#252446")
                leftPadding: ui.du(2);topPadding: ui.du(2);rightPadding: ui.du(2)
                Label { text: "Teams10";textStyle { color: Color.create("#babaff");fontWeight: FontWeight.Bold } }
                Label { text: root.authenticated?(root.unreadCount+" chat chưa đọc"):"Chưa đăng nhập";textStyle.color: Color.White;multiline: true }
                Label {
                    visible: root.authenticated && root.previewCover
                    text: root.coverLine;textFormat: TextFormat.Plain;multiline: true
                    textStyle { color: Color.White;fontSize: FontSize.Small }
                }
            }
        },
        UpdateSheet { id: otaSheet },
        Timer {
            id: startupUpdate
            interval: 6000
            repeat: false
            running: true
            onTriggered: {
                if(root.updater && !root.updater.busy)root.updater.check();
            }
        },
        ArrayDataModel { id: chatsModel },
        ArrayDataModel { id: contactsModel },
        Timer {
            interval: 2500
            repeat: true
            running: root.authenticated && root.foreground && !root.activeChat && (root.selectedTab===0 || root.selectedTab===3)
            onTriggered: Teams.controller().warmNext()
        },
        Timer { id: searchDelay;interval: 160;onTriggered: root.rebuildChats() },
        Timer {
            interval: 850
            running: root.authenticated && root.foreground && !root.activeChat && !root.sparePage && !root.recovering && root.selectedTab<2
            onTriggered: { if(!root.activeChat&&!root.sparePage)root.sparePage=chatDef.createObject(); }
        },
        Timer { id: pendingTimer; interval: 100;repeat: false;onTriggered: root.openPending() },
        Timer {
            interval: Math.max(1000,root.reconnectDelay)
            running: root.reconnectDelay>0
            onTriggered: {if(root.reconnectDelay>0&&Teams.controller())Teams.controller().restoreSession();}
        },
        Timer {
            interval: 4000
            repeat: true
            running: root.foreground && root.authenticated && !!root.activeChat
            onTriggered: Teams.controller().pollMessages()
        },
        Timer {
            interval: 12000
            repeat: true
            running: root.foreground && root.authenticated
            onTriggered: Teams.controller().refreshChats()
        },
        Timer { interval: 350;repeat: true;running: root.waitingSession;onTriggered: Teams.controller().restoreSession() },
        Connections { target: teamsNet;onOpenConversation: pendingTimer.restart() },
        Timer { id: bootstrapTimer; interval: 1; repeat: false; onTriggered: root.initializeService() },
        Connections { target: Application; onFullscreen: { root.foreground=true;if(root.authenticated&&Teams.controller())Teams.controller().tick(); } onThumbnail: root.foreground=false; onInvisible: root.foreground=false },
        Connections { target: teamsNet; onCompleted: { if(Teams.controller()) Teams.controller().receive(id,status,body,error,headers); } },
        Timer { id: loginTimer; interval: 5000; repeat: false; onTriggered: { if(Teams.controller()) Teams.controller().pollLogin(); } },
        Connections { target: teamsNet;onPollTick: { if(root.authenticated&&Teams.controller()){teamsNet.ensureBackground();if(!root.foreground&&teamsNet.backgroundEnabled())Teams.controller().refreshChats();} } },
        ComponentDefinition { id: chatDef; source: "asset:///ChatPage.qml" },
        SystemDialog {
            id: logoutDialog
            title: "Đăng xuất Teams10?"
            body: "Xóa phiên đã lưu, thông báo Hub và cache tin nhắn trên máy. Không xóa lịch sử trên Teams."
            confirmButton.label: "Đăng xuất"
            cancelButton.label: "Hủy"
            onFinished: { if(result===SystemUiResult.ConfirmButtonSelection) { Teams.controller().signOut();if(!teamsNet.clearCache()) root.statusText="Đã đăng xuất nhưng chưa xóa được cache trên máy."; } }
        },
        Sheet {
            id: setupSheet
            Page {
                titleBar: TitleBar { title: "Giới thiệu Teams10"; dismissAction: ActionItem { title: "Đóng"; onTriggered: setupSheet.close() } }
                ScrollView {
                    Container {
                        leftPadding: ui.du(3);rightPadding: ui.du(3);topPadding: ui.du(3)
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
                                    Label { text: "Phát triển ứng dụng Teams10";multiline: true;textStyle { color: Color.create("#c7d7e8");fontSize: FontSize.Small } }
                                }
                            }
                            Label { text: "chungtd.natv@gmail.com";textFormat: TextFormat.Plain;multiline: true;textStyle { color: Color.create("#6de0c0");fontSize: FontSize.Small } }
                            Label { text: "BBM PIN  ·  2C21 B67C";textStyle { color: Color.White;fontWeight: FontWeight.Bold } }
                            Button {
                                text: "Sao chép PIN"
                                onClicked: { text=teamsNet.copyMessage("2C21B67C")?"Đã sao chép PIN":"Thử lại" }
                            }
                        }
                        Label { text: "1. Bấm Đăng nhập Microsoft; không nhập Client ID hay mật khẩu vào app.\n\n2. Trên điện thoại/PC khác, mở microsoft.com/devicelogin, nhập mã đang hiển thị và xác nhận tài khoản công ty/trường học.\n\n3. Đây là client độc lập. Luồng tương thích dùng định danh public-client Teams giống purple-teams; màn hình Microsoft có thể hiện tên Microsoft Teams. Teams10 không phải ứng dụng Microsoft.\n\n4. Chờ app xác nhận dịch vụ chat rồi chọn hội thoại có sẵn để đọc/gửi văn bản.\n\n5. Nếu cần, nhập domain/Tenant tổ chức trước khi lấy mã mới. Để trống sẽ dùng organizations.\n\nNếu Microsoft/tenant từ chối đăng nhập hoặc yêu cầu thiết bị/ứng dụng được quản lý, app sẽ dừng và hiển thị lỗi. Không có cách vượt chính sách trong app.\n\nĐăng nhập tài khoản cá nhân chưa được hỗ trợ; có thể chat với liên hệ cá nhân nếu dịch vụ công ty cho phép. Chưa có gọi điện, tạo chat mới, channels hoặc gửi tệp."; multiline: true }
                    }
                }
            }
        }
    ]
}
