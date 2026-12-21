import bb.cascades 1.4
import bb.multimedia 1.0
import bb.system 1.0
import QtQuick 1.0
import "channels.js" as ChannelData

// VietTV10: the video is a native window that the Cascades UI cannot draw over. So the picture
// gets a column of its own: the logo on top, the picture, then the bottom bar (the player's
// status, the favourite channels' logos, and the function buttons). Full screen (the chrome hidden
// while a channel plays) gives the picture the whole screen.
Page {
    id: root
    // A sheet is open: the video window is a separate native window that draws above the
    // Cascades UI, so it shrinks to a dot meanwhile (never hidden: re-showing it gives a new
    // window group and the app exits).
    property bool volumeOpen: false
    property bool sheetOpen: false
    // Size of the column the picture sits in (from LayoutUpdateHandler).
    property real frameWidth: 0
    property real frameHeight: 0
    // The chrome shows whenever the user opens it or nothing is on air (it holds the status).
    property bool panelOpen: tv.overlayVisible || !(tv.playing || tv.busy)
    property bool isFullScreen: !panelOpen
    // Size of the picture window: a 16:9 box centred in the column, or the whole screen when
    // full screen with Tự động.
    property real surfaceWidth: 0
    property real surfaceHeight: 0

    function fitFrame() {
        var w = root.frameWidth, h = root.frameHeight
        if (w < 2 || h < 2) return
        if (root.sheetOpen) {
            root.surfaceWidth = 1
            root.surfaceHeight = 1
            return
        }
        if (root.isFullScreen && tv.fitScreen) {
            root.surfaceWidth = w
            root.surfaceHeight = h
            return
        }
        // Keeps the broadcast ratio: the widest 16:9 box that fits the column (black around it).
        var boxWidth = Math.min(w, Math.round(h * 16 / 9))
        root.surfaceWidth = boxWidth
        root.surfaceHeight = Math.round(boxWidth * 9 / 16)
    }
    function openBrowser(favoritesOnly) {
        if (root.sheetOpen) return
        channelBrowser.favoritesMode = favoritesOnly
        root.sheetOpen = true
        channelBrowser.open()
    }
    function openAbout() {
        aboutSheet.open()
    }
    function play(id) {
        tv.playChannel(id)
        tv.startVideo(videoSurface.windowGroup)   // no-op until the video window exists
    }
    // "chuyển kênh": the channel before or after the one on air, in list order (wraps around).
    function step(delta) {
        var rows = ChannelData.channels, n = rows.length
        if (n === 0) return
        var index = 0
        for (var i = 0; i < n; i++) if (rows[i].id === tv.currentChannelId) { index = i; break }
        root.play(rows[(index + delta + n) % n].id)
    }
    onSheetOpenChanged: root.fitFrame()
    onCreationCompleted: {
        // Start the channel list first: a layout error below must never leave it unloaded.
        tv.setChannels(ChannelData.channels)
        tv.initialize()
        quickList.rebuild()
        fitFrame()
        if (tv.currentChannelId.length > 0) root.play(tv.currentChannelId)
    }

    Container {
        id: column
        background: Color.Black
        horizontalAlignment: HorizontalAlignment.Fill
        verticalAlignment: VerticalAlignment.Fill
        layout: StackLayout { orientation: LayoutOrientation.TopToBottom }

        // ---- logo, on top (hidden in full screen) ----
        Container {
            id: header
            visible: root.panelOpen
            horizontalAlignment: HorizontalAlignment.Fill
            background: Color.create("#0b1729")
            leftPadding: ui.du(0.6); rightPadding: ui.du(0.8); topPadding: ui.du(0.4); bottomPadding: ui.du(0.4)
            layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
            ImageView {
                imageSource: "asset:///brand-mark.png"
                preferredWidth: ui.du(4.6); preferredHeight: ui.du(4.6)
                scalingMethod: ScalingMethod.AspectFit
            }
            ImageView {
                imageSource: "asset:///brand-wordmark.png"
                preferredWidth: ui.du(10.3); preferredHeight: ui.du(4.4)
                scalingMethod: ScalingMethod.AspectFit
                verticalAlignment: VerticalAlignment.Center
                leftMargin: ui.du(0.4)
            }
            Label {
                layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                verticalAlignment: VerticalAlignment.Center
                text: tv.playing ? "●  TRỰC TIẾP" : (tv.busy ? "ĐANG KẾT NỐI" : "ĐÃ DỪNG")
                textStyle { textAlign: TextAlign.Right; color: tv.playing ? Color.create("#62e9c4") : Color.create("#ffcc80"); fontSize: FontSize.XSmall; fontWeight: FontWeight.Bold }
            }
        }

        // The picture. A tap on it toggles the chrome (and so full screen).
        Container {
            id: videoFrame
            layoutProperties: StackLayoutProperties { spaceQuota: 1 }
            horizontalAlignment: HorizontalAlignment.Fill
            verticalAlignment: VerticalAlignment.Fill
            background: Color.Black
            layout: DockLayout {}
            gestureHandlers: [TapHandler { onTapped: tv.toggleOverlay() }]
            attachedObjects: [
                LayoutUpdateHandler {
                    id: frameLayout
                    onLayoutFrameChanged: {
                        root.frameWidth = layoutFrame.width
                        root.frameHeight = layoutFrame.height
                        root.fitFrame()
                    }
                }
            ]
            ForeignWindowControl {
                id: videoSurface
                windowId: "viettv-live"
                horizontalAlignment: HorizontalAlignment.Center
                verticalAlignment: VerticalAlignment.Center
                preferredWidth: root.surfaceWidth
                minWidth: root.surfaceWidth
                maxWidth: root.surfaceWidth
                preferredHeight: root.surfaceHeight
                minHeight: root.surfaceHeight
                maxHeight: root.surfaceHeight
                updatedProperties: WindowProperty.Size | WindowProperty.Position | WindowProperty.Visible
                // The window group is empty until the control is shown: start the stream then.
                onWindowGroupChanged: tv.startVideo(videoSurface.windowGroup)
                // Taps on the video window are passed to the Cascades UI (videoFrame's TapHandler).
                forwardedInputTypes: InputType.Touch | InputType.Pointer
            }
        }

        // ---- bottom bar (hidden in full screen): the programme on air, the favourite
        // channels' logos, then the function buttons ----
        Container {
            id: bottomBar
            visible: root.panelOpen
            horizontalAlignment: HorizontalAlignment.Fill
            background: Color.create("#0b1729")
            topPadding: ui.du(0.4); bottomPadding: ui.du(0.5)
            layout: StackLayout { orientation: LayoutOrientation.TopToBottom }

            // Line 1: what the player is doing.
            Container {
                id: panel
                leftPadding: ui.du(0.8); rightPadding: ui.du(0.8); topPadding: ui.du(0.2)
                layout: StackLayout { orientation: LayoutOrientation.TopToBottom }
                Container {
                    layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                    Label {
                        text: tv.playing ? tv.currentName : tv.status
                        multiline: false
                        textFormat: TextFormat.Plain
                        layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                        textStyle { color: Color.White; fontWeight: FontWeight.Bold; fontSize: FontSize.Small }
                    }
                    Button {
                        visible: !tv.busy && !tv.playing && tv.currentChannelId.length > 0
                        text: "Thử lại"
                        onClicked: root.play(tv.currentChannelId)
                    }
                    ActivityIndicator {
                        visible: tv.busy
                        running: visible
                        verticalAlignment: VerticalAlignment.Center
                    }
                }
            }

            Container {
                visible: root.volumeOpen
                preferredHeight: ui.du(12.6)
                leftPadding: ui.du(1); rightPadding: ui.du(1)
                background: Color.create("#142a40")
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                Button {
                    text: "−"
                    preferredWidth: ui.du(9)
                    verticalAlignment: VerticalAlignment.Center
                    enabled: tv.volume > 0
                    onClicked: tv.volume = Math.max(0,tv.volume-5)
                }
                Slider {
                    fromValue: 0
                    toValue: 100
                    value: tv.volume
                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                    verticalAlignment: VerticalAlignment.Center
                    onValueChanged: { if(root.volumeOpen && Math.round(value)!==tv.volume)tv.volume=Math.round(value); }
                }
                Label {
                    text: tv.volume+"%"
                    verticalAlignment: VerticalAlignment.Center
                    textStyle { color: Color.create("#86f5db"); fontSize: FontSize.Small }
                }
                Button {
                    text: "+"
                    preferredWidth: ui.du(9)
                    verticalAlignment: VerticalAlignment.Center
                    enabled: tv.volume < 100
                    onClicked: tv.volume = Math.min(100,tv.volume+5)
                }
            }
            // Line 2: the favourite channels' logos (tap one to play it).
            ListView {
                id: quickList
                visible: !root.volumeOpen
                property string currentId: tv.currentChannelId
                preferredHeight: ui.du(12.6)
                layout: StackListLayout { orientation: LayoutOrientation.LeftToRight }
                dataModel: ArrayDataModel { id: quickModel }
                function rebuild() {
                    quickModel.clear()
                    var rows = tv.quickChannels
                    for(var i=0;i<rows.length;i++) quickModel.append(rows[i])
                }
                onTriggered: root.play(dataModel.data(indexPath).id)
                listItemComponents: [
                    ListItemComponent {
                        type: ""
                        CustomListItem {
                            id: tile
                            preferredWidth: ui.du(14)
                            Container {
                                horizontalAlignment: HorizontalAlignment.Fill
                                verticalAlignment: VerticalAlignment.Fill
                                background: ListItemData.id === tile.ListItem.view.currentId ? Color.create("#6de0c0") : Color.create("#18273a")
                                topPadding: ui.du(0.3); bottomPadding: ui.du(0.3); leftPadding: ui.du(0.4); rightPadding: ui.du(0.4)
                                layout: StackLayout { orientation: LayoutOrientation.TopToBottom }
                                Container {
                                    horizontalAlignment: HorizontalAlignment.Fill
                                    preferredHeight: ui.du(9)
                                    background: ListItemData.logoBg.length ? Color.create(ListItemData.logoBg) : Color.create("#18334a")
                                    topPadding: ui.du(0.4); bottomPadding: ui.du(0.4); leftPadding: ui.du(0.6); rightPadding: ui.du(0.6)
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
                                        textStyle { color: Color.create("#6de0c0"); fontWeight: FontWeight.Bold; fontSize: FontSize.Medium }
                                    }
                                }
                                Label {
                                    text: ListItemData.name
                                    horizontalAlignment: HorizontalAlignment.Fill
                                    textFormat: TextFormat.Plain
                                    multiline: false
                                    textStyle { color: ListItemData.id === tile.ListItem.view.currentId ? Color.Black : Color.White; fontSize: FontSize.XXSmall; textAlign: TextAlign.Center }
                                }
                            }
                        }
                    }
                ]
                attachedObjects: [
                    Connections {
                        target: tv
                        onFavoritesChanged: {
                            quickList.rebuild()
                        }
                    }
                ]
            }

            // Line 3: the function buttons (tall tabs: each one is an easy touch target).
            Container {
                leftPadding: ui.du(0.2)
                rightPadding: ui.du(0.2)
                topPadding: ui.du(0.2)
                preferredHeight: ui.du(9.8)
                layout: StackLayout { orientation: LayoutOrientation.LeftToRight }
                NavButton {
                    text: "Kênh"
                    icon: "asset:///nav-channels.png"
                    accent: false
                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                    onTapped: root.openBrowser(false)
                }
                NavButton {
                    text: "Đã lưu"
                    icon: "asset:///nav-star.png"
                    accent: false
                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                    onTapped: root.openBrowser(true)
                }
                NavButton {
                    text: "Trước"
                    icon: "asset:///nav-prev.png"
                    accent: true
                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                    onTapped: root.step(-1)
                }
                NavButton {
                    text: "Sau"
                    icon: "asset:///nav-next.png"
                    accent: true
                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                    onTapped: root.step(1)
                }
                NavButton {
                    text: "Âm lượng"
                    icon: "asset:///nav-volume.png"
                    accent: root.volumeOpen
                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                    onTapped: root.volumeOpen = !root.volumeOpen
                }
                NavButton {
                    text: "Cài đặt"
                    icon: "asset:///nav-settings.png"
                    accent: false
                    layoutProperties: StackLayoutProperties { spaceQuota: 1 }
                    onTapped: root.openAbout()
                }
            }
        }
    }
    attachedObjects: [
        Connections { target: tv; onFitScreenChanged: { root.fitFrame() } },
        Connections { target: tv; onOverlayChanged: { root.fitFrame() } },
        // Chrome shown or hidden changes the picture's size (full screen): recompute after the binding.
        Connections { target: root; onPanelOpenChanged: { root.fitFrame() } },
        Connections { target: tv; onPlaybackChanged: { Application.mainWindow.screenIdleMode = (tv.playing || tv.busy) ? ScreenIdleMode.KeepAwake : ScreenIdleMode.Normal } },
        Connections {
            target: Application
            onThumbnail: { tv.stop() }
            onFullscreen: { var id = tv.takeResumeChannel(); if (id.length > 0) root.play(id) }
        },
        Connections { target: channelBrowser; onChannelChosen: { root.play(id) } },
        Connections { target: channelBrowser; onBrowserClosed: { root.sheetOpen = false } },
        Connections { target: aboutSheet; onOpened: { root.sheetOpen = true } },
        Connections { target: aboutSheet; onClosed: { root.sheetOpen = false } },
        ChannelBrowser { id: channelBrowser },
        AboutSheet { id: aboutSheet }
    ]
}
