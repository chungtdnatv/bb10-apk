function pending(row) {
    return row.fresh + row.learn + row.review
}
function library(rows, language) {
    var filtered=[], pick=null
    for(var i=0;i<rows.length;i++){
        var row=rows[i]
        if(language && row.title.indexOf(language+" · ")!==0)continue
        filtered.push(row)
        if(!pending(row))continue
        if(!pick || row.learn+row.review > pick.learn+pick.review)pick=row
    }
    return {rows:filtered,pick:pick}
}
function interval(value) {
    return (value||"").replace(/m$/, " phút").replace(/d$/, " ngày")
}
