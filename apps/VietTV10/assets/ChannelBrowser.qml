import bb.cascades 1.4
import QtQuick 1.0
import "guide.js" as GuideLogic

Sheet {
    id: browser
    property bool favoritesMode: false
    property bool populated: false
    property int resultCount: 0
    property variant groupItems: []      // the group sheet's rows: { label, value }
    property int groupIndex: 0
    signal channelChosen(string id)
    signal browserClosed()
    onOpened: {
        populated=false
        if (!browser.favoritesMode && groupItems.length!==tv.groups.length+1) rebuildGroups()
        else if (!browser.favoritesMode) pickGroup(0)
        searchField.text=""
        if (favoritesMode) tv.setFavoritesOnly(true); else tv.showAllChannels()
        // Fill the list now too: the channelsChanged signal above may not reach us if it is unchanged.
        browser.refresh()
    }
    onClosed: { populated=false; tv.setFavoritesOnly(false); browser.browserClosed() }
    function groupTitle(name) { return GuideLogic.groupName(name) }
    function rebuildGroups() {
        var items=[{ label: "Tất cả nhóm", value: "" }]
        var names=tv.groups
        for (var i=0;i<names.length;i++) items.push({ label: GuideLogic.groupName(names[i]), value: names[i] })
        groupItems=items
        groupModel.clear()
        for (var j=0;j<items.length;j++) groupModel.append(items[j])
        pickGroup(0)
    }
    function pickGroup(index) {
        groupIndex=index
        groupLabel.text=groupItems[index].label
        tv.selectedGroup=groupItems[index].value
    }
    // Favourites first. A model rebuild resets the list to the top, so it only happens
    // when the visible rows change; including changes to star state.
    function refresh() {
        var rows=tv.visibleChannels
        var ordered=GuideLogic.orderFavorites(rows)
        if (!populated || !GuideLogic.sameRows(channelModel, ordered)) {
            channelModel.clear()
            for (var j=0;j<ordered.length;j++) channelModel.append(ordered[j])
        }
        resultCount=ordered.length
        populated=true
        countLabel.text=(browser.favoritesMode ? "★ " : "") + ordered.length + (browser.favoritesMode ? " kênh yêu thích" : " kênh")
    }
    Page {
        titleBar: TitleBar {
            title: browser.favoritesMode ? "Kênh yêu thích" : "Tất cả kênh"
            dismissAction: ActionItem { title: "Đóng"; onTriggered: browser.close() }
        }
        Container {
            background: Color.create("#08111f")
            leftPadding: ui.du(0.8); rightPadding: ui.du(0.8); topPadding: ui.du(0.5)
            TextField {
                id: searchField
                hintText: "Tìm kênh hoặc nhóm, có thể gõ không dấu"
                onTextChanged: tv.search(text)
            }
            Container {
                visible: !browser.favoritesMode
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                Label { text: "Nhóm"; verticalAlignment: VerticalAlignment.Center; textStyle { color: Color.create("#9eb4ca"); fontSize: FontSize.Small } }
                // A plain chip (the platform DropDown draws its own face and hid this background).
                Container {
                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                    preferredHeight: ui.du(5.6)
                    leftMargin: ui.du(0.6)
                    background: Color.create("#1d3047")
                    layout: DockLayout {}
                    Label {
                        id: groupLabel
                        text: "Tất cả nhóm"
                        textFormat: TextFormat.Plain
                        verticalAlignment: VerticalAlignment.Center
                        horizontalAlignment: HorizontalAlignment.Left
                        leftMargin: ui.du(1)
                        textStyle { color: Color.White; fontSize: FontSize.Small }
                    }
                    Label {
                        text: "Đổi"
                        verticalAlignment: VerticalAlignment.Center
                        horizontalAlignment: HorizontalAlignment.Right
                        rightMargin: ui.du(1)
                        textStyle { color: Color.create("#6de0c0"); fontSize: FontSize.XSmall }
                    }
                    gestureHandlers: [ TapHandler { onTapped: groupSheet.open() } ]
                }
            }
            Label { id: countLabel; text: ""; textStyle { color: Color.create("#9eb4ca"); fontSize: FontSize.XSmall } }
            Label {
                visible: browser.populated && browser.resultCount === 0
                text: searchField.text.length ? "Không tìm thấy kênh. Thử từ khóa khác." : "Chạm ☆ trong danh sách kênh để thêm vào Yêu thích."
                multiline: true
                textStyle { color: Color.create("#bccfe3"); fontSize: FontSize.Small }
            }
            ListView {
                id: channelList
                property string activeId: tv.playing ? tv.currentChannelId : ""
                function groupTitle(name) { return browser.groupTitle(name) }
                dataModel: ArrayDataModel { id: channelModel }
                layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                function toggleFavorite(id, favorite) { tv.setFavorite(id, favorite) }
                onTriggered: {
                    var row=dataModel.data(indexPath)
                    browser.channelChosen(row.id)
                    browser.close()
                }
                listItemComponents: [
                    ListItemComponent {
                        type: ""
                        CustomListItem {
                            id: channelRow
                            dividerVisible: false
                            property bool live: channelRow.ListItem.view.activeId === ListItemData.id
                            Container {
                                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                                background: channelRow.live ? Color.create("#10443f") : Color.create("#122339")
                                topMargin: ui.du(0.2)
                                leftPadding: ui.du(0.6); rightPadding: ui.du(0.6)
                                topPadding: ui.du(0.7); bottomPadding: ui.du(0.7)
                                Container {
                                    preferredWidth: ui.du(8); preferredHeight: ui.du(5.2)
                                    background: ListItemData.logoBg.length ? Color.create(ListItemData.logoBg) : Color.create("#18334a")
                                    topPadding: ui.du(0.3); bottomPadding: ui.du(0.3); leftPadding: ui.du(0.5); rightPadding: ui.du(0.5)
                                    layout: DockLayout {}
                                    ImageView {
                                        imageSource: ListItemData.logo
                                        visible: ListItemData.logo.length>0
                                        scalingMethod: ScalingMethod.AspectFit
                                        horizontalAlignment: HorizontalAlignment.Fill
                                        verticalAlignment: VerticalAlignment.Fill
                                    }
                                    Label {
                                        text: ListItemData.badge
                                        visible: ListItemData.logo.length===0
                                        horizontalAlignment: HorizontalAlignment.Center
                                        verticalAlignment: VerticalAlignment.Center
                                        textStyle { color: Color.create("#6de0c0"); fontWeight: FontWeight.Bold; fontSize: FontSize.Small }
                                    }
                                }
                                Container {
                                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                                    leftPadding: ui.du(0.7)
                                    verticalAlignment: VerticalAlignment.Center
                                    Label {
                                        text: (channelRow.live ? "●  " : "") + ListItemData.name
                                        textFormat: TextFormat.Plain
                                        textStyle { color: Color.White; fontWeight: FontWeight.Bold; fontSize: FontSize.Medium }
                                    }
                                    Label {
                                        text: channelRow.ListItem.view.groupTitle(ListItemData.group) + (ListItemData.quality.length ? "  •  "+ListItemData.quality : "") + (ListItemData.note.length ? "  •  "+ListItemData.note : "")
                                        textFormat: TextFormat.Plain
                                        textStyle { color: Color.create("#aec5dc"); fontSize: FontSize.XSmall }
                                    }
                                }
                                // A Button (not a tappable Label) consumes the tap, so starring a
                                // channel never falls through to the row, which would switch channel.
                                Button {
                                    id: starButton
                                    text: ListItemData.favorite ? "★" : "☆"
                                    preferredWidth: ui.du(6.2); preferredHeight: ui.du(5)
                                    verticalAlignment: VerticalAlignment.Center
                                    onClicked: channelRow.ListItem.view.toggleFavorite(ListItemData.id, !ListItemData.favorite)
                                }
                            }
                        }
                    }
                ]
            }
        }
    }
    attachedObjects: [
        ArrayDataModel { id: groupModel },
        Sheet {
            id: groupSheet
            Page {
                titleBar: TitleBar {
                    title: "Nhóm kênh"
                    dismissAction: ActionItem { title: "Đóng"; onTriggered: groupSheet.close() }
                }
                ListView {
                    dataModel: groupModel
                    listItemComponents: [
                        ListItemComponent {
                            type: ""
                            StandardListItem { title: ListItemData.label }
                        }
                    ]
                    onTriggered: { browser.pickGroup(indexPath[0]); groupSheet.close() }
                }
            }
        },
        // visibleChannels is NOTIFY channelsChanged: there is no onVisibleChannelsChanged.
        Connections { target: tv; onChannelsChanged: { if (browser.populated) browser.refresh() } }
    
    ]
}
