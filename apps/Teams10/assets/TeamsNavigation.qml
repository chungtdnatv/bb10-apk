import bb.cascades 1.4
Container {
    id: navigation
    property int tagCount: 0
    property bool light: false
    property int selectedIndex: 0
    signal sectionSelected(int index)
    horizontalAlignment: HorizontalAlignment.Fill
    background: navigation.light?Color.create("#ebebfa"):Color.create("#242424")
    preferredHeight: ui.du(12)
    layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
    TeamsTab { light: navigation.light;caption: "Chat";icon: "chat";selected: navigation.selectedIndex===0;onChosen: navigation.sectionSelected(0) }
    TeamsTab { light: navigation.light;caption: "Danh bạ";icon: "people";selected: navigation.selectedIndex===1;onChosen: navigation.sectionSelected(1) }
    TeamsTab { light: navigation.light;caption: navigation.tagCount?"Nhắc "+navigation.tagCount:"Nhắc tôi";symbol: "@";selected: navigation.selectedIndex===3;onChosen: navigation.sectionSelected(3) }
    TeamsTab { light: navigation.light;caption: "365";symbol: "▦";selected: navigation.selectedIndex===4;onChosen: navigation.sectionSelected(4) }
    TeamsTab { light: navigation.light;caption: "Hồ sơ";icon: "profile";selected: navigation.selectedIndex===2;onChosen: navigation.sectionSelected(2) }
}
