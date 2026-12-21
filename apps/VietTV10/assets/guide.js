// Pure helpers shared by ChannelBrowser.qml (imported as GuideLogic). Node tests execute these
// functions directly.

// "01-Truyền hình Quốc gia (VTV)" -> "Truyền hình Quốc gia (VTV)"; the numeric prefix only orders groups.
function groupName(name) {
    if (!name) return ""
    return /^\d\d-(.+)$/.test(name) ? name.substring(3) : name
}

// Favourites first, the rest keep their order (channels.js is stored in group order).
function orderFavorites(rows) {
    var favs = [], rest = []
    for (var i = 0; i < rows.length; i++) (rows[i].favorite ? favs : rest).push(rows[i])
    return favs.concat(rest)
}

function quickPageCount(count) {
    return Math.max(1, Math.ceil(count / 5))
}

function clampPage(page, count) {
    var last = quickPageCount(count) - 1
    return page > last ? last : (page < 0 ? 0 : page)
}

// Pages rebuild only when the visible rows change, including a changed star at the same index.
function sameRows(model, rows) {
    if (!model || model.size() !== rows.length) return false
    for (var i = 0; i < rows.length; i++) if (model.value(i).id !== rows[i].id || model.value(i).favorite !== rows[i].favorite) return false
    return true
}
