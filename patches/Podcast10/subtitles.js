// UTF-8 SubRip, WebVTT and Podcasting 2.0 JSON. Time in milliseconds.
function clock(s) {
    var m=/^(?:(\d{1,3}):)?(\d{2}):(\d{2})[.,](\d{1,3})$/.exec(s)
    if(!m||+m[2]>59||+m[3]>59)return -1
    return ((+(m[1]||0)*60 + +m[2])*60 + +m[3])*1000 + Number((m[4]+"00").slice(0,3))
}
function parse(raw) {
    var rows=[]
    if(!raw||raw.length>2097152)return rows
    function add(a,b,body) {
        if(!isFinite(a)||!isFinite(b)||a<0||b<=a||typeof body!=="string")return
        var text=body.replace(/<br\s*\/?\s*>/gi,"\n").replace(/<[^>]{1,150}>/g,"").replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&amp;/g,"&").trim()
        if(text)rows.push({start:a,end:b,text:text.slice(0,1200)})
    }
    raw=raw.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n").trim()
    if(raw.charAt(0)==="{"){
        var list
        try{list=JSON.parse(raw).segments}catch(e){return []}
        if(!(list instanceof Array))return []
        for(var k=0;k<list.length&&k<20000;k++){
            var seg=list[k]
            if(seg&&seg.startTime!=null&&seg.endTime!=null)add(seg.startTime*1000,seg.endTime*1000,seg.body)
        }
    }else{
        var blocks=raw.split(/\n[ \t]*\n+/)
        for(var i=0;i<blocks.length&&rows.length<20000;i++){
            var lines=blocks[i].split("\n")
            if(/^(NOTE|STYLE|REGION)(\s|$)/.test(lines[0]))continue
            var j=lines[0].indexOf("-->")>=0?0:1
            var m=/^\s*(\S+)\s+-->\s+(\S+)/.exec(lines[j]||"")
            if(m)add(clock(m[1]),clock(m[2]),lines.slice(j+1).join("\n"))
        }
    }
    rows.sort(function(a,b){return a.start-b.start})
    var last=0
    for(var n=0;n<rows.length;n++){last=Math.max(last,rows[n].end);rows[n].until=last}
    return rows
}
function at(rows,ms){
    var l=0,r=rows.length
    while(l<r){var mid=(l+r)>>1;if(rows[mid].start<=ms)l=mid+1;else r=mid}
    var out=[]
    for(var i=l-1;i>=0&&rows[i].until>ms&&out.length<3;i--)
        if(ms<rows[i].end)out.unshift(rows[i].text)
    return out.join("\n")
}
// Only fetch timed text from HTTPS DNS names supplied with the chosen episode.
function ccSource(url,type) {
    var s=String(url||"").trim()
    if(s.length>4096||!/^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,63}(?::443)?\/[^\s\\]*$/i.test(s))return ""
    if(/^https:\/\/[^/]+\.(?:local|localhost|internal)(:443)?\//i.test(s))return ""
    if(/^(?:text\/html|text\/plain|application\/pdf)/i.test(String(type||""))&&!/\.(vtt|srt|json)(?:[?#]|$)/i.test(s))return ""
    return s
}
// Normalize transcript fields from RSS/catalog adapters and description HTML.
function ccTranscript(item) {
    if(!item)return {url:"",type:"",language:""}
    var keys=["transcriptUrl","transcript_url","transcript","podcastTranscriptUrl","podcast_transcript_url"]
    for(var i=0;i<keys.length;i++){
        var v=item[keys[i]]
        if(typeof v==="string"&&/^https:\/\//i.test(v))return {url:v,type:String(item.transcriptType||item.transcript_type||""),language:String(item.transcriptLanguage||item.language||"")}
    }
    var raw=String(item.description||item.meta||item.contentEncoded||"")
    var re=/https:\/\/[^\s"'<>]+\.(?:vtt|srt|json)(?:\?[^\s"'<>]*)?/ig,m
    while((m=re.exec(raw))!==null)return {url:m[0].replace(/[),.;]+$/g,""),type:/\.vtt(?:\?|$)/i.test(m[0])?"text/vtt":/\.json(?:\?|$)/i.test(m[0])?"application/json":"application/x-subrip",language:""}
    return {url:"",type:"",language:""}
}
