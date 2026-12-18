.pragma library
// SPDX-License-Identifier: GPL-3.0-or-later
// Device/protocol adaptation: purple-teams (Eion Robb) and squads-app (kernoeb).
// Toolkit formatting helpers retain their original MIT notice in Toolkit-MIT.txt.

// Keep snapshots of flat presentation rows. Cascades can append a whole
// QVariantList at once, and replace individual rows without losing scroll.
function syncRows(model,previous,rows) {
    var n=previous.length,m=rows.length,i=0;
    if(!m){if(n)model.clear();return rows;}
    if(!n){model.append(rows);return rows;}
    if(m>n&&rows[0].id!==previous[0].id&&rows[m-n].id===previous[0].id){
        model.insert(0,rows.slice(0,m-n));
        previous=rows.slice(0,m-n).concat(previous);n=m;
    }
    for(i=0;i<Math.min(n,m);i++){
        var a=previous[i],b=rows[i],changed=false;
        for(var key in b){
            if(key==="faces"||key==="faceIds")continue;
            if(a[key]!==b[key]){changed=true;break;}
        }
        if(!changed)for(var old in a)if(!(old in b)){changed=true;break;}
        if(changed)model.replace(i,b);
    }
    if(m>n)model.append(rows.slice(n));
    while(n>m)model.removeAt(--n);
    return rows;
}
function trim(value) { return String(value || "").replace(/^\s+|\s+$/g, ""); }
function form(values) {
    var out=[];
    for (var key in values) out.push(encodeURIComponent(key)+"="+encodeURIComponent(values[key]));
    return out.join("&");
}
function parse(text) { try { return JSON.parse(text); } catch (e) { return null; } }
function markdownTable(text) {
    if(text.indexOf("|")<0||text.indexOf("---")<0)return text;
    function fields(line){
        return trim(line).replace(/^\||\|$/g,"").split("|");
    }
    var lines=text.split(/\r?\n/);
    for(var i=1;i<lines.length;i++){
        if(lines[i].indexOf("---")<0)continue;
        var bars=fields(lines[i]),count=bars.length;
        if(count<2||fields(lines[i-1]).length!==count)continue;
        var valid=true;
        for(var k=0;k<count;k++)if(!/^:?-{3,}:?$/.test(trim(bars[k])))valid=false;
        if(!valid)continue;
        lines.splice(i,1);
        for(var j=i-1;j<lines.length;j++){
            var row=fields(lines[j]);
            if(row.length!==count)break;
            for(k=0;k<count;k++)row[k]=trim(row[k])||"—";
            lines[j]=row.join("\t");
        }
        i=j;
    }
    return lines.join("\n");
}
function plainHtml(html) {
    var text=String(html || "").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, "");
    if(/<tr\b/i.test(text)){
        text=text.replace(/<\/?(?:tbody|thead|tfoot)\b[^>]*>/gi,"").replace(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi,function(all,row){
            var cells=[],match,re=/<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]\s*>/gi;
            while((match=re.exec(row))){
                var cell=match[2].replace(/<br\s*\/?\s*>|<\/(?:div|p|li)>/gi," ").replace(/<[^>]*>/g,"");
                cells.push(trim(cell.replace(/\s+/g," "))||"—");
                var span=Math.min(16,Number(tagAttributes(" "+match[1]).colspan)||1);
                for(var n=1;n<span;n++)cells.push("—");
            }
            return cells.length?"\n"+cells.join("\t")+"\n":all;
        }).replace(/\n\s*\n/g,"\n");
    }
    text=text.replace(/<emoji\b([^>]*)>([\s\S]*?)<\/emoji>/gi,function(all,attributes,content){var alt=/\balt=(?:"([^"]*)"|'([^']*)')/i.exec(attributes);return content||(alt&&(alt[1]||alt[2]))||"";});
    text=text.replace(/<img\b[^>]*\balt=(?:"([^"]*)"|'([^']*)')[^>]*>/gi,function(all,a,b){return a||b||"";});
    text=text.replace(/<br\s*\/?\s*>/gi,"\n").replace(/<\/(p|div|li)>/gi,"\n").replace(/<[^>]*>/g, "");
    if(text.indexOf("\t")>=0)text=text.replace(/\n[ \r]*\n/g,"\n");
    return markdownTable(decodeEntities(text));
}
function decodeEntities(text) {
    return String(text||"").replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi,function(all,entity) {
        if(entity.charAt(0)!=="#")return HTML_ENTITIES[entity] || all;
        var code=entity.charAt(1).toLowerCase()==="x"?parseInt(entity.slice(2),16):parseInt(entity.slice(1),10);
        if(!isFinite(code)||code<1||code>0x10ffff||(code>=0xd800&&code<=0xdfff))return "�";
        if(code<=0xffff)return String.fromCharCode(code);
        code-=0x10000;return String.fromCharCode(0xd800+(code>>10),0xdc00+(code&1023));
    });
}
function timestamp(text) {
    var m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?Z$/.exec(String(text || ""));
    if(m) return Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3]),Number(m[4]),Number(m[5]),Number(m[6]),Number(((m[7] || "")+"000").slice(0,3)));
    return Date.parse(text) || 0;
}
function initial(name) {var s=trim(name)||"?",c=s.charCodeAt(0);return s.substring(0,c>=0xd800&&c<=0xdbff?2:1).toUpperCase();}
function displayTime(text) {
    var value=timestamp(text);if(!value)return "";
    var d=new Date(value);function two(n){return n<10?"0"+n:String(n);}
    return two(d.getDate())+"/"+two(d.getMonth()+1)+"/"+d.getFullYear()+" "+two(d.getHours())+":"+two(d.getMinutes());
}
function mentionRows(data){
    var result=[];
    for(var i=0;i<data.length;i++){
        var r=data[i];
        result.push({title:(r.seen?"":"● ")+r.sender+" · "+r.title,detail:r.text,
            stamp:displayTime(r.time),key:r.key,id:r.id,chat:r.chat,caption:r.title,url:r.url,channel:r.channel});
    }
    return result;
}
function calendarShift(anchor,mode,step) {
    var d=new Date(anchor);
    d.setHours(0,0,0,0);
    if(mode===2){d.setDate(1);d.setMonth(d.getMonth()+step);}
    else d.setDate(d.getDate()+step*(mode===1?7:1));
    return d.getTime();
}
function calendarRange(anchor,mode) {
    var d=new Date(calendarShift(anchor,mode,0)),month=d.getMonth(),year=d.getFullYear();
    if(mode)d.setDate(d.getDate()-(d.getDay()+6)%7);
    var start=d.getTime(),first=d.getDate()+"/"+(d.getMonth()+1);
    d.setDate(d.getDate()+(mode===2?42:mode===1?7:1));
    var end=d.getTime();
    d.setDate(d.getDate()-1);
    return {start:start,end:end,month:month,label:mode===2?"Tháng "+(month+1)+"/"+year:
        (mode===1?first+" – ":"")+d.getDate()+"/"+(d.getMonth()+1)+"/"+d.getFullYear()};
}
function graphTime(value){
    var s=(value||{}).dateTime||"";
    return s?timestamp(/(Z|[+-]\d\d:\d\d)$/.test(s)?s:s+"Z"):0;
}
function calendarRows(events,anchor,mode,now) {
    var range=calendarRange(anchor,mode),today=calendarShift(now,0,0),rows=[],days=[];
    function two(n){return n<10?"0"+n:String(n);}
    function clock(t){var d=new Date(t);return two(d.getHours())+":"+two(d.getMinutes());}
    for(var i=0;i<(mode===2?42:mode===1?7:1);i++){
        var day=calendarShift(range.start,0,i),end=calendarShift(day,0,1),date=new Date(day);
        var items=[],slots=[];
        for(var j=0;j<events.length;j++){
            var e=events[j];
            if(!e.start||e.start>=end||e.end<=day)continue;
            items.push(e);
            var first=e.allDay?24:new Date(Math.max(day,e.start)).getHours();
            var last=e.allDay?24:new Date(Math.min(end,e.end)-1).getHours();
            for(var k=first;k<=last;k++){
                if(!slots[k])slots[k]=[];
                slots[k].push(e);
            }
        }
        days.push({day:day,num:date.getDate(),today:day===today,dim:date.getMonth()!==range.month,items:items,slots:slots});
    }
    if(mode===0){
        for(var h=-1;h<24;h++){
            var group=days[0].slots[h<0?24:h]||[],count=0;
            for(var a=0;a<group.length;a++){
                var event=group[a];
                if(h>=0&&new Date(Math.max(event.start,range.start)).getHours()!==h)continue;
                rows.push({title:event.title,stamp:h<0?"Cả ngày":clock(event.start)+" – "+clock(event.end),detail:event.place,url:event.url,occupied:true,hour:h});
                count++;
            }
            if(!count&&h>=0)rows.push({title:"",stamp:two(h)+":00",occupied:group.length>0,hour:h});
        }
    }else{
        for(var r=0;r<(mode===2?6:25);r++){
            var row={axis:mode===2?"":r===0?"Cả ngày":two(r-1)};
            for(var c=0;c<7;c++){
                var info=days[mode===2?r*7+c:c],list=mode===2?info.items:info.slots[r===0?24:r-1]||[];
                row["c"+c]={day:info.day,today:info.today,dim:mode===2&&info.dim,
                    label:mode===2?String(info.num):"",count:list.length};
            }
            rows.push(row);
        }
    }
    return rows;
}
function chatResults(rows,pins,mode,query) {
    var top=[],rest=[],needle=trim(query).toLowerCase();
    for(var i=0;i<rows.length;i++){
        var item=rows[i],pin=!!pins["$"+item.id];
        if((mode===1&&!item.unread)||(mode===2&&item.type!=="group")||(mode===3&&!pin))continue;
        if(needle && (item.title+" "+item.preview).toLowerCase().indexOf(needle)<0)continue;
        var copy={};
        for(var k in item)if(item.hasOwnProperty(k))copy[k]=item[k];
        copy.pinned=pin;
        (pin?top:rest).push(copy);
    }
    return top.concat(rest);
}
function messageResults(rows,saved,onlySaved,query) {
    var result=[],day="",needle=trim(query).toLowerCase();
    if(onlySaved){
        var available={},all=[];
        for(var a=0;a<rows.length;a++)available["$"+rows[a].id]=rows[a];
        for(var k in saved)if(saved.hasOwnProperty(k) && saved[k])
            all.push(available[k]||saved[k]);
        all.sort(function(a,b){return timestamp(a.time)-timestamp(b.time);});
        rows=all;
    }
    for(var i=0;i<rows.length;i++){
        var m=rows[i],star=!!saved["$"+m.id];
        if(onlySaved && !star)continue;
        if(needle && (m.sender+" "+m.text+" "+(m.quoteText||"")+" "+(m.quoteName||"")+" "+(m.fileName||"")).toLowerCase().indexOf(needle)<0)continue;
        var date=displayTime(m.time).split(" ")[0];
        result.push({id:m.id,sender:m.sender,text:m.text||"",mine:!!m.mine,time:m.time,
            senderId:m.senderId||"",quoteId:m.quoteId||"",quoteName:m.quoteName||"",quoteAvatar:m.quoteAvatar||"",quoteText:m.quoteText||"",
            filesJson:m.filesJson||(m.fileUrl?JSON.stringify([{url:m.fileUrl,name:"Mở tệp"}]):"[]"),fileName:m.fileName||"",fileUrl:m.fileUrl||"",reactions:m.reactions||"",avatar:m.avatar||"",imagesJson:m.imagesJson||"[]",saved:star,day:day===date?"":date});
        day=date;
    }
    return result;
}
function quoteText(m) {
    return "> "+m.sender+" · "+displayTime(m.time)+"\n> "+String(m.text).replace(/\n/g,"\n> ")+"\n";
}
function mergeMessages(oldRows,newRows) {
    var map={}, rows=[],i;
    for(i=0;i<oldRows.length;++i) if(oldRows[i].id) map["$"+oldRows[i].id]=oldRows[i];
    for(i=0;i<newRows.length;++i) if(newRows[i].id) map["$"+newRows[i].id]=newRows[i];
    var times={};
    for(var id in map){rows.push(map[id]);times[id]=timestamp(map[id].time);}
    rows.sort(function(a,b) { var d=times["$"+a.id]-times["$"+b.id]; return d || (a.id<b.id?-1:a.id>b.id?1:0); });
    return rows.slice(-500);
}

// Public identifier used by the upstream work/school compatibility clients, not a secret.
var CLIENT_ID="1fec8e78-bce4-4aaf-ab1b-5451cc387264";
var ROOT="https://teams.microsoft.com";
var SCOPES={spaces:"https://api.spaces.skype.com/.default",csa:"https://chatsvcagg.teams.microsoft.com/.default",chat:"https://ic3.teams.office.com/.default",profile:"https://graph.microsoft.com/.default"};
function isGuid(value) {return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);}
function serviceFor(url) {
    if(url===ROOT+"/api/authsvc/v1.0/authz")return "spaces";
    if(/^https:\/\/graph\.microsoft\.com\/v1\.0\/me(?:\?[^\s#]*)?$/.test(url))return "profile";
    if(/^https:\/\/teams\.microsoft\.com\/api\/mt\/(emea|amer|apac)\/beta\/users\/(?:fetchShortProfile|fetchFederated|fetchTflConsumers|[^/?#\s]+\/profilepicturev2\/[^/?#\s]+)(?:\?[^\s#]*)?$/.test(url))return "spaces";
    if(/^https:\/\/teams\.microsoft\.com\/api\/csa\/(?:(?:emea|amer|apac)\/)?api\/v2\/teams\/users\/me(?:\?[^\s#]*)?$/.test(url))return "csa";
    if(/^https:\/\/teams\.microsoft\.com\/api\/chatsvc\/(emea|amer|apac)\/v1\/users\/ME\/conversations\/[^/?#\s]+\/messages(?:\?[^\s#]*)?$/.test(url))return "chat";
    return "";
}
function regionFromLocation(location) {
    var match=/^(?:https:\/\/teams\.microsoft\.com)?\/api\/csa\/(emea|amer|apac)\/api\/v2\/teams\/users\/me(?:\?[^\s#]*)?$/.exec(String(location||""));
    return match?match[1]:"";
}
function callLink(address, video) {
    var user=String(address||"").replace(/^\s+|\s+$/g,"");
    if(user.length>254 || !/^[a-z0-9._+#-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(user))return "";
    return "https://teams.microsoft.com/l/call/0/0?users="+encodeURIComponent(user)+(video?"&withVideo=true":"");
}
function validChatId(id) { return typeof id==="string" && id.length<=2048 && /^(19:|8:|48:notes$)/.test(id) && !/[\u0000-\u0020\u007f]/.test(id); }
function escapeHtml(text) {return String(text).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\r?\n/g,"<br>");}
function messageTime(m) {return m.composetime||m.composeTime||m.originalarrivaltime||m.originalArrivalTime||"";}
function chatImageUrl(value) {
    var url=trim(decodeEntities(value));
    if(url.length>4096)return "";
    var m=/^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*)(\/v1\/objects\/[A-Za-z0-9_-]{1,512}\/views\/(?:imgo|imgt[1-3]|imgpsh_(?:fullsize|mobile|preview)))(?:\?[^\s#<>"'\\]*)?$/.exec(url);
    if(!m)return "";
    if(m[1]!=="api.asm.skype.com"&&!/^[a-z0-9-]+-api\.asm\.skype\.com$/.test(m[1])&&!/^[a-z0-9-]+\.asyncgw\.teams\.microsoft\.com$/.test(m[1]))return "";
    return url;
}
function tagAttributes(tag) {
    var out={},re=/\s([a-z][a-z0-9_:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,m;
    while((m=re.exec(tag)))out[m[1].toLowerCase()]=decodeEntities(m[2]!==undefined?m[2]:m[3]!==undefined?m[3]:m[4]);
    return out;
}
function messageImages(m) {
    var kind=m.messagetype||m.messageType||"";
    if(m.deletedDateTime||kind==="Control/MessageDelete"||kind.indexOf("RichText")!==0)return [];
    var images=[],seen={},raw=String(m.content||"").replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,""),match;
    var tags=/<(?:img|a|URIObject)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
    while(images.length<4&&(match=tags.exec(raw))) {
        var a=tagAttributes(match[0]);
        if(/emoji/i.test(a.itemtype||""))continue;
        var url=chatImageUrl(a.src)||chatImageUrl(a["data-src"])||chatImageUrl(a["url_thumbnail"])||chatImageUrl(a["original-src"])||chatImageUrl(a["target-src"])||chatImageUrl(a.href);
        if(!url&&/^<URIObject\b/i.test(match[0])&&/^Picture\./i.test(a.type||""))url=chatImageUrl(String(a.uri||"").replace(/\/$/,"")+"/views/imgpsh_fullsize");
        if(!url||seen["$"+url])continue;
        seen["$"+url]=true;images.push({url:url,alt:trim(a.alt)||"Ảnh trong tin nhắn",source:"",status:"pending",width:0,height:0});
    }
    return images;
}
// Skype chat wraps bot attachments in a Swift element. Graph returns the
// same card as an object or a JSON string in attachments[].content.
function swiftCard(encoded) {
    if(!encoded||encoded.length>262144)return null;
    var alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    var input=encoded.replace(/\s/g,"").replace(/-/g,"+").replace(/_/g,"/").replace(/=+$/,"");
    var bits=0,value=0,bytes=[];
    for(var i=0;i<input.length;i++){
        var n=alphabet.indexOf(input.charAt(i));
        if(n<0)return null;
        value=(value<<6)|n;bits+=6;
        if(bits>=8){bits-=8;bytes.push("%"+(256+((value>>bits)&255)).toString(16).slice(1));}
    }
    try{return parse(decodeURIComponent(bytes.join("")));}catch(e){return null;}
}
function cardContent(m,raw) {
    var props=m.properties||{};
    if(typeof props==="string")props=parse(props)||{};
    var lines=[],seen=0,size=0,hasCard=false;
    function clean(s){
        if(typeof s!=="string"&&typeof s!=="number")return "";
        return trim(plainHtml(String(s).slice(0,16384))).replace(/\*\*([^*]+)\*\*/g,"$1");
    }
    function add(s){
        if(s&&size<32768){lines.push(s);size+=s.length;}
    }
    function walk(v,depth){
        if(!v||depth>16||++seen>900||size>=32768)return;
        if(typeof v==="string"){
            if(v.length<=262144&&/^\s*[\[{]/.test(v))walk(parse(v),depth+1);
            return;
        }
        if(Array.isArray(v)){
            for(var i=0;i<v.length&&seen<900;i++)walk(v[i],depth+1);
            return;
        }
        if(typeof v!=="object"||v.isVisible===false)return;
        var type=String(v.type||v["@type"]||"");
        if(/^Action\.|^Input\./i.test(type))return;
        if(v.contentType&&!/card|connector|adaptive/i.test(v.contentType))return;
        if(v.contentType||/Card$/i.test(type)||v.sections||v.body)hasCard=true;
        if(v.attachments)walk(v.attachments,depth+1);
        if(v.content)walk(v.content,depth+1);
        if(v.card)walk(v.card,depth+1);
        if(v.adaptiveCard)walk(v.adaptiveCard,depth+1);
        add(clean(v.title||v.activityTitle));
        add(clean(v.subtitle||v.activitySubtitle));
        add(clean(v.text||v.activityText||v.altText));
        if(Array.isArray(v.inlines)){
            var runs=[];
            for(var j=0;j<v.inlines.length&&j<128;j++){
                var run=v.inlines[j]||{};runs.push(typeof run==="string"?run:run.text||"");
            }
            add(clean(runs.join("")));
        }
        if(Array.isArray(v.facts)){
            for(var k=0;k<v.facts.length&&k<100;k++){
                var f=v.facts[k]||{};
                add(clean(f.title||f.name)+"\t"+clean(f.value));
            }
        }
        if(type==="TableRow"&&Array.isArray(v.cells)){
            var cells=[];
            for(var c=0;c<v.cells.length&&c<32;c++){
                var start=lines.length;walk(v.cells[c],depth+1);
                cells.push(lines.splice(start).join(" ")||"—");
            }
            add(cells.join("\t"));return;
        }
        walk(v.body,depth+1);walk(v.sections,depth+1);walk(v.items,depth+1);
        walk(v.columns,depth+1);walk(v.rows,depth+1);
        if(!lines.length)add(clean(v.summary||v.fallbackText));
    }
    walk(m.attachments,0);
    if(!m.attachments||!m.attachments.length)walk(props.attachments,0);
    walk(props.cards||props.card||props.adaptiveCard,0);
    if(!lines.length&&props.swift)walk(props.swift,0);
    var swift=/<swift\b[^>]*>/gi,match,count=0;
    while(count++<4&&(match=swift.exec(raw))){
        hasCard=true;
        walk(swiftCard(tagAttributes(match[0]).b64),0);
    }
    if(/^\s*[\[{]/.test(raw)&&/AdaptiveCard|MessageCard|vnd\.microsoft\.card/i.test(raw))walk(raw,0);
    if(!hasCard&&!/Media_Card|AdaptiveCard|MessageCard|^Card$/i.test(m.messagetype||m.messageType||""))return "";
    var summary=clean(m.summary||props.summary);
    var prefix=/^\s*[\[{]/.test(raw)?"":trim(plainHtml(raw.replace(/<URIObject\b[^>]*>[\s\S]*?<\/URIObject>/gi,"")));
    if(prefix&&lines.indexOf(prefix)<0)lines.unshift(prefix);
    return lines.join("\n")||summary||"[Thẻ Workflows chưa có nội dung để hiển thị]";
}
function supportedMessage(m,kind){
    return kind==="Text"||kind.indexOf("RichText")===0||/^(?:AdaptiveCard|MessageCard|Card)$/i.test(kind)||
        (!/^Control\//.test(kind)&&!!((m.attachments&&m.attachments.length)||(m.properties&&(m.properties.cards||m.properties.card||m.properties.attachments))||/<swift\b/i.test(m.content||"")));
}
function channelText(m){
    return messageText({content:(m.body||{}).content||"",attachments:m.attachments,summary:m.summary,
        deletedDateTime:m.deletedDateTime,messagetype:"RichText/Html"});
}
function messageText(m) {
    var kind=m.messagetype||m.messageType||"",raw=String(m.content||"");
    if(m.deletedDateTime || kind==="Control/MessageDelete")return "[Tin nhắn đã xóa]";
    if(m.attachments||m.properties||/Card/i.test(kind)||/<swift\b/i.test(raw)||/^\s*[\[{]/.test(raw)){
        var card=cardContent(m,raw);
        if(card)return card;
    }
    if(kind==="Text")return plainHtml(raw.replace(/</g,"&lt;").replace(/>/g,"&gt;"));
    var images=messageImages(m);
    if(images.length) {
        if(kind.indexOf("RichText/Media_")===0)return "";
        raw=raw.replace(/<img\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi,function(tag){var a=tagAttributes(tag);if(/emoji/i.test(a.itemtype||""))return tag;return chatImageUrl(a.src)||chatImageUrl(a["data-src"])||chatImageUrl(a["url_thumbnail"])||chatImageUrl(a["original-src"])||chatImageUrl(a["target-src"])?"":tag;});
        return trim(plainHtml(raw));
    }
    if(kind==="RichText/Html" || kind==="RichText")return trim(plainHtml(raw)) || "[Nội dung không phải văn bản]";
    if(kind.indexOf("RichText/Media_")===0)return "[Tệp/ảnh chưa được hỗ trợ]";
    return trim(plainHtml(raw));
}
var GRAPH="https://graph.microsoft.com/v1.0/";
function graphPart(value) {
    var s=String(value||"");
    return s.length<=1024 && s!=="." && s!==".." && /^[A-Za-z0-9_:!@.-]+$/.test(s)?encodeURIComponent(s):"";
}
function tagged(m,oid) {
    if(!oid || m.deletedDateTime || m.messagetype==="Control/MessageDelete")return false;
    var list=m.mentions||(m.properties||{}).mentions||[];
    if(typeof list==="string")list=parse(list)||[];
    if(!Array.isArray(list))return false;
    for(var i=0;i<list.length;i++){
        var a=list[i]||{},who=a.mentioned||{},user=who.user||{};
        if(who.conversation||who.tag||who.application)continue;
        var id=String(user.id||a.mri||a.userId||a.objectId||"").replace(/^8:orgid:/i,"").toLowerCase();
        if(id===oid.toLowerCase())return true;
    }
    return false;
}
function attachmentList(m) {
    if(m.deletedDateTime||m.messagetype==="Control/MessageDelete")return [];
    var props=typeof m.properties==="string"?parse(m.properties):m.properties;
    var rows=[],seen={};
    function add(url,name) {
        url=trim(decodeEntities(url)).replace(/ /g,"%20");
        if(url.length>4096||!/^https:\/\/(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*\.sharepoint\.com|1drv\.ms|onedrive\.live\.com)(?::443)?\/[^\s\\<>"\u0000-\u001f]*$/i.test(url)||seen["$"+url]||rows.length>=10)return;
        seen["$"+url]=true;
        var path=url.split(/[?#]/)[0].split("/").pop();
        try{path=decodeURIComponent(path);}catch(e){}
        rows.push({name:String(name||path||"Tệp Microsoft 365").slice(0,180),url:url});
    }
    function collect(list) {
        if(typeof list==="string")list=parse(list);
        if(!list)return;
        if(!Array.isArray(list))list=[list];
        for(var i=0;i<list.length&&i<20;i++){
            var f=list[i];if(!f)continue;
            var urls=[f.objectUrl,f.contentUrl,f.webUrl,f.shareUrl,f.url,f.fileUrl];
            for(var j=0;j<urls.length;j++){
                if(!urls[j])continue;
                var before=rows.length;add(urls[j],f.fileName||f.name||f.title);
                if(rows.length>before)break;
            }
        }
    }
    collect((props||{}).files);collect(m.attachments);collect(m.files);
    var raw=String(m.content||"").replace(/<a\b[^>]*>/gi,function(tag){add(tagAttributes(tag).href||"","");return " ";});
    var links=raw.replace(/<[^>]*>/g," ").match(/https:\/\/[^\s<>"']+/gi)||[];
    for(var i=0;i<links.length&&i<30;i++)add(links[i],"");
    return rows;
}
function fileCaption(json){
    var files=parse(json||"[]")||[];
    return files.length>1?files.length+" tệp · Xem":(files[0]||{}).name||"Mở tệp";
}
function downloadLink(url){
    if(!/^https:\/\/(?:[a-z0-9.-]+\.sharepoint\.com|onedrive\.live\.com)\//i.test(url))return "";
    var parts=url.split("#")[0].split("?"),args=(parts.slice(1).join("?")||"").split("&"),keep=[];
    for(var i=0;i<args.length;i++)if(args[i]&&!/^(web|download)=/i.test(args[i]))keep.push(args[i]);
    keep.push("download=1");
    return parts[0]+"?"+keep.join("&");
}
function fileLink(m) {var files=attachmentList(m);return files.length?files[0].url:"";}
function splitReply(m) {
    var raw=String(m.content||""),kind=m.messagetype||m.messageType||"",props=m.properties||{};
    if(m.deletedDateTime||kind==="Control/MessageDelete")return {body:raw};
    var q={body:raw,id:String(m.replyToId||props.replyToId||""),name:"",text:"",peer:""};
    var block=kind.indexOf("RichText")===0&&/<blockquote\b([^>]*)>([\s\S]*?)<\/blockquote\s*>/i.exec(raw);
    if(block){
        var a=tagAttributes(" "+block[1]),inner=block[2];
        var author=/<(?:strong|b|span)\b([^>]*)>([\s\S]*?)<\/(?:strong|b|span)>/i.exec(inner);
        var preview=/<(?:p|span|div)\b[^>]*itemprop\s*=\s*["']preview["'][^>]*>([\s\S]*?)<\/(?:p|span|div)>/i.exec(inner);
        q.id=a.itemid||a["data-message-id"]||q.id;
        if(author&&(/itemprop\s*=\s*["']mri/i.test(author[1])||/schema\.skype\.com\/Reply/i.test(a.itemtype||""))){
            q.peer=tagAttributes(" "+author[1]).itemid||"";
            q.name=trim(plainHtml(author[2]));inner=inner.replace(author[0],"");
        }
        inner=inner.replace(/<span\b[^>]*itemprop=["']time["'][^>]*>[\s\S]*?<\/span>/gi,"");
        q.text=trim(plainHtml(preview?preview[1]:inner))||(/<img\b/i.test(inner)?"[Ảnh]":"");
        q.body=trim(raw.replace(block[0],""));
    }else{
        if(!/^(?:<[^>]*>|\s)*(?:>|&gt;) /.test(raw))return q;
        var old=/^> (.+?) · [^\n]+\n((?:> [^\n]*(?:\n|$))+)/.exec(messageText(m));
        if(old){q.name=old[1];q.text=trim(old[2].replace(/^> /gm,""));q.plain=trim(messageText(m).slice(old[0].length));}
    }
    return q;
}
function replyMarkup(ref) {
    if(!ref||!ref.id)return "";
    function attr(s){return escapeHtml(String(s||"").replace(/[\r\n]/g,"").slice(0,256));}
    var preview=ref.text||ref.fileName||(ref.imagesJson&&ref.imagesJson!=="[]"?"[Ảnh]":"[Tin nhắn]");
    return '<blockquote itemscope="" itemtype="http://schema.skype.com/Reply" itemid="'+attr(ref.id)+'"><strong itemprop="mri" itemid="'+attr(ref.senderId)+'">'+escapeHtml(ref.sender||"")+'</strong><span itemprop="time" itemid="'+attr(ref.time)+'"></span><p itemprop="preview">'+escapeHtml(preview.slice(0,600))+'</p></blockquote>';
}
// The chat API groups participants under emotions, Graph sends a row per user.
var reactionKinds=[
    ["1f44d","Thích","👍","like","thumbsup","yes","+1","y"],
    ["2764","Yêu thích","❤","heart","love","redheart"],
    ["1f602","Cười","😂","laugh","haha","lol","rofl","laughing","😆","🤣"],
    ["1f631","Ngạc nhiên","😮","surprised","surprise","wow","shock","😯","😱"],
    ["1f622","Buồn","😢","sad","cry","crying","😭"],
    ["1f621","Giận","😡","angry","mad","😠"],
    ["1f44f","Vỗ tay","👏","clap","applause","clapping"],
    ["1f64f","Cảm ơn","🙏","pray","thanks","foldedhands"],
    ["1f389","Chúc mừng","🎉","party","celebrate","partypopper"],
    ["1f525","Lửa","🔥","fire"],
    ["1f44e","Không thích","👎","dislike","thumbsdown","no","-1"],
    ["1f4aa","Mạnh mẽ","💪","muscle","flex"],
    ["1f64c","Hoan hô","🙌","raisedhands"],
    ["1f603","Vui","😃","smile","😀","😊"],
    ["1f60d","Mê thích","😍","hearteyes"]
];
function reactionKind(value){
    var raw=trim(value),key=raw.toLowerCase().replace(/\ufe0f|\ud83c[\udffb-\udfff]|[():_ ]/g,"");
    for(var i=0;i<reactionKinds.length;i++){
        var kind=reactionKinds[i];
        if(kind[0]===key||kind.indexOf(key,2)>=2)return kind;
    }
    return ["",raw.slice(0,32)];
}
function reactionSummary(m){
    if(m.deletedDateTime||m.messagetype==="Control/MessageDelete")return "";
    function unpack(v){return typeof v==="string"?parse(v):v;}
    var props=unpack(m.properties)||{},items=unpack(m.reactions);
    if(!items||!items.length)items=unpack(props.emotions)||unpack(m.emotions)||unpack(props.reactions);
    if(!items)return "";
    var groups={},order=[],result=[];
    function add(name,row){
        var kind=reactionKind(name),key="$"+(kind[0]||kind[1]);
        if(!kind[1])return;
        if(!groups[key]){
            groups[key]={kind:kind,ids:{},unique:0,anonymous:0,total:0};order.push(key);
        }
        var group=groups[key],users=unpack(row.users),count=Number(row.count!==undefined?row.count:row.userCount);
        if(isFinite(count)&&count>=0)group.total=Math.max(group.total,Math.floor(count));
        if(!Array.isArray(users)){
            if(!row.user&&!row.userId&&!row.mri&&isFinite(count))return;
            users=[row.user||row];
        }
        for(var i=0;i<users.length;i++){
            var person=users[i];if(!person)continue;
            var who=person.user||person;
            var id=typeof who==="string"?who:who.mri||who.id||who.userId||who.oid;
            if(!id){group.anonymous++;continue;}
            var uid="$"+String(id).toLowerCase().replace(/^8:orgid:/,"");
            if(!group.ids[uid]){group.ids[uid]=true;group.unique++;}
        }
    }
    if(Array.isArray(items)){
        for(var i=0;i<items.length;i++){
            var row=items[i]||{};
            add(row.reactionType||row.key||row.type||row.emoji,row);
        }
    }else{
        for(var name in items)if(Object.prototype.hasOwnProperty.call(items,name)){
            var entry=items[name];
            if(entry!=null)add(name,Array.isArray(entry)?{users:entry}:typeof entry==="object"?entry:{count:entry});
        }
    }
    for(var j=0;j<order.length;j++){
        var g=groups[order[j]],n=Math.max(g.unique+g.anonymous,g.total);
        if(n>0)result.push({icon:g.kind[0],label:g.kind[1],count:n});
    }
    return result.length?JSON.stringify(result):"";
}
function reactionBadges(text){
    if(!text)return [];
    var rows=parse(text);
    if(Array.isArray(rows))return rows;
    // Older offline previews store pairs such as "like 2  heart 1".
    var out=[],re=/(\S+)\s+(\d+)/g,match;
    while((match=re.exec(text))){
        var kind=reactionKind(match[1]);
        if(Number(match[2]))out.push({icon:kind[0],label:kind[1],count:Number(match[2])});
    }
    return out;
}
function senderIdentity(m) {
    var sender=String(m.from||"");
    if(sender.indexOf("/contacts/")!==-1)sender=sender.slice(sender.lastIndexOf("/contacts/")+10);
    if(/^8%3a/i.test(sender)){try{sender=decodeURIComponent(sender);}catch(e){}}
    if(/^8:orgid:/i.test(sender))sender="8:orgid:"+sender.slice(8).toLowerCase();
    return sender;
}
function normalizedMessage(m) {
    var sender=senderIdentity(m);
    var reply=splitReply(m),body={content:reply.body,summary:m.summary,deletedDateTime:m.deletedDateTime,messagetype:m.messagetype||m.messageType,properties:m.properties,attachments:m.attachments,files:m.files};
    var images=messageImages(body),files=attachmentList(body),text=reply.plain!==undefined?reply.plain:messageText(body);
    if((reply.text||files.length)&&(text==="[Nội dung không phải văn bản]"||text==="[Tệp/ảnh chưa được hỗ trợ]"))text="";
    return {id:String(m.id),quoteId:reply.id||"",quoteName:reply.name||"",quotePeer:reply.peer||"",quoteText:reply.text||"",filesJson:JSON.stringify(files),fileName:files.length?files[0].name:"",fileUrl:files.length?files[0].url:"",reactions:reactionSummary(m),text:text,images:images,imagesJson:JSON.stringify(images),sender:m.imdisplayname||m.imDisplayName||sender||"Hệ thống",senderId:sender,time:messageTime(m),clientMessageId:String(m.clientmessageid||m.clientMessageId||"")};
}
function utcString(ms) {
    var d=new Date(ms);function p(n){return n<10?"0"+n:String(n);}
    return d.getUTCFullYear()+"-"+p(d.getUTCMonth()+1)+"-"+p(d.getUTCDate())+"T"+p(d.getUTCHours())+":"+p(d.getUTCMinutes())+":"+p(d.getUTCSeconds())+"."+("00"+d.getUTCMilliseconds()).slice(-3)+"Z";
}
function utf8Length(value) {
    var size=0;
    for(var i=0;i<value.length;i++){var c=value.charCodeAt(i);if(c<128)size++;else if(c<2048)size+=2;else if(c>=0xd800&&c<=0xdbff&&i+1<value.length&&value.charCodeAt(i+1)>=0xdc00&&value.charCodeAt(i+1)<=0xdfff){size+=4;i++;}else size+=3;}
    return size;
}
function create(io) {
    var api={},generation=0,serial=0,requests={},tenant="organizations",account="",refresh="",tokens={},tokenJobs=[],pendingTokens={},tokenBusy=false;
    var device="",deadline=0,pollInterval=5000,region="emea",profile=null,chatEpoch=0,hasMessagePage=false,lastClientId=0,knownNames={},lastRawChats=[];
    var people={},peoplePending={},photos={},photoPending={},resolving=false;
    var mediaToken="",mediaExpires=0,mediaWaiters=[],mediaBusy=false,mediaFailure="",imageResults={},imageQueue=[],imageActive=0;
    var state={chatRevision:0,messageRevision:0,tagsRevision:0,officeRevision:0,persistenceError:false,phase:"signedOut",status:"Đăng nhập qua mã Microsoft; không cần App Registration riêng.",profile:null,code:"",chats:[],messages:[],chatId:"",chatTitle:"",chatsMore:"",messagesMore:"",loadingChats:false,loadingMessages:false,sending:false};
    function clearOffice(){
        state.chatRevision++;state.messageRevision++;state.tagsRevision++;state.officeRevision++;
        officeSerial++;attachmentJob=null;mentionMap={};mentionDirty=false;
        state.tags=[];state.tagCount=0;state.scanning=false;state.scanStatus="";
        warmed={};warming=false;warmPause=0;calendarStarted=false;state.calendarMore=false;
        state.officeRows=[];state.officeBusy=false;state.officeStatus="";
        state.fileBusy=false;state.fileReady=false;state.fileNote="";
    }
    function notify(){io.changed(state);}
    function status(text){state.status=text;notify();}
    function request(method,url,body,headers,cb) {
        var id=++serial,epoch=generation;
        requests[id]=function(code,text,error,h){if(epoch===generation)cb(code,parse(text),error,h||{});};
        io.send(id,method,url,body||"",headers||{});
    }
    api.receive=function(id,code,text,error,headers){var cb=requests[id];delete requests[id];if(cb)cb(code,text,error,headers);};
    function errorText(code,data,error,headers) {
        var detail=data&&(data.error_description||data.message||(data.error&&data.error.message)||(data.status&&data.status.text)||data.error)||"";
        if(code===429)return "Microsoft giới hạn yêu cầu. Đợi "+(headers["retry-after"]||"một lúc")+" giây rồi thử lại.";
        if(code===401||code===403)return "Microsoft/tenant từ chối phiên hoặc quyền truy cập. "+String(detail);
        return error?"Lỗi HTTPS/kết nối: "+error:"Microsoft HTTP "+code+": "+String(detail||"Phản hồi chưa được hỗ trợ");
    }
    function oauth(path,values,cb) {request("POST","https://login.microsoftonline.com/"+tenant+path,form(values),{"Content-Type":"application/x-www-form-urlencoded"},cb);}
    var restoring=false,retryDelay=5000,feedPause=0,chatPause=0,autoPause=0,lastPage="",refreshAfterSend=false;
    function cooldown(code,headers){
        if(code===429){
            var seconds=Number((headers||{})["retry-after"]);
            return io.now()+1000*(isFinite(seconds)&&seconds>0?seconds:60);
        }
        return !code||code===408||code>=500?io.now()+10000:0;
    }
    function persist() {
        if(!io.saveSession||!refresh||!profile)return;
        state.persistenceError=!io.saveSession(JSON.stringify({version:1,clientId:CLIENT_ID,tenant:tenant,refresh:refresh,profile:profile,region:region}));
    }
    api.restoreSession=function() {
        if(!io.loadSession||restoring||state.phase==="ready")return false;
        var retrying=state.retryMs>0;state.retryMs=0;
        var saved=parse(io.loadSession());
        if(saved&&saved.busy){state.phase="waitingSession";status("Đang đợi dịch vụ nền bàn giao phiên…");return true;}
        if(!saved){if(retrying||state.phase==="waitingSession"){reset();status("Chưa có phiên đã lưu. Hãy đăng nhập Microsoft.");}return false;}
        if(saved.invalid||saved.version!==1||saved.clientId!==CLIENT_ID||!saved.refresh||!/^[a-z0-9][a-z0-9.-]{0,252}$/i.test(saved.tenant||"")||/^(common|consumers)$/i.test(saved.tenant)){reset();status("Phiên lưu không đọc được. Hãy đăng nhập lại.");return false;}
        reset();restoring=true;tenant=saved.tenant;refresh=saved.refresh;profile=saved.profile||null;state.phase="connecting";status("Đang khôi phục phiên Microsoft…");
        var direct=profile&&isGuid(profile.id)&&isGuid(profile.tenantId)&&/^(emea|amer|apac)$/.test(saved.region||"");
        if(direct)region=saved.region;
        function restored(access,error,code,headers,reason){
            if(access){
                if(!direct){establish(access);return;}
                var who=readProfile(access);
                if(!who||who.id!==profile.id||who.tenantId!==profile.tenantId){
                    direct=false;tokenFor("spaces",true,restored);return;
                }
                profile=who;
                bootstrap(true);return;
            }
            if((code===400||code===401)&&reason==="invalid_grant"&&io.clearSession)io.clearSession();
            failLogin(code,null,error,headers||{});
        }
        tokenFor(direct?"csa":"spaces",true,restored);
        return true;
    };
    function storeToken(scope,data) {
        if(!data||typeof data.access_token!=="string"||!data.access_token)return false;
        var ttl=Number(data.expires_in||3600);if(!isFinite(ttl)||ttl<=0)ttl=3600;
        tokens[scope]={value:data.access_token,expires:io.now()+Math.max(1,ttl-60)*1000};
        if(data.refresh_token){refresh=data.refresh_token;persist();}
        return true;
    }
    function pumpTokens() {
        if(tokenBusy||!tokenJobs.length)return;
        var scope=tokenJobs.shift();tokenBusy=true;
        oauth("/oauth2/v2.0/token",{client_id:CLIENT_ID,grant_type:"refresh_token",refresh_token:refresh,scope:SCOPES[scope]+" openid profile offline_access"},function(code,data,error,headers){
            var ok=code===200&&storeToken(scope,data),callbacks=pendingTokens[scope]||[];
            delete pendingTokens[scope];
            var failure=ok?"":errorText(code,data,error,headers);
            for(var i=0;i<callbacks.length;++i)callbacks[i](ok?tokens[scope].value:"",failure,code,headers,data&&data.error);
            tokenBusy=false;pumpTokens();
        });
    }
    function tokenFor(scope,force,cb) {
        if(!force&&tokens[scope]&&tokens[scope].expires>io.now()){cb(tokens[scope].value,"",200);return;}
        if(!refresh){cb("","Thiếu refresh token. Hãy đăng nhập lại.",401);return;}
        if(pendingTokens[scope]){pendingTokens[scope].push(cb);return;}
        pendingTokens[scope]=[cb];if(scope==="chat")tokenJobs.unshift(scope);else tokenJobs.push(scope);pumpTokens();
    }
    function authenticated(method,url,body,cb,retried,moved) {
        var scope=url.indexOf(GRAPH)===0?"profile":serviceFor(url);
        if(!scope){cb(0,null,"Đích API không hợp lệ",{});return;}
        tokenFor(scope,false,function(access,error,code,tokenHeaders){
            if(!access){cb(code===undefined?401:code,null,error,tokenHeaders||{});return;}
            request(method,url,body,{Authorization:"Bearer "+access,"Content-Type":method==="PUT"?"application/octet-stream":"application/json",Accept:url===ROOT+"/api/authsvc/v1.0/authz"?"application/json; ver=1.0":"application/json"},function(c,data,e,h){
                if(c===401&&!retried){tokenFor(scope,true,function(renewed,why,statusCode,renewHeaders){if(renewed)authenticated(method,url,body,cb,true,moved);else cb(statusCode||401,null,why,renewHeaders||{});});}
                else if(c>=300&&c<400&&method==="GET"&&scope==="chat"&&!moved) {
                    var next=String(h.location||""),original=url.split("?")[0];
                    if(next.charAt(0)==="/")next=ROOT+next;
                    var target=next.split("?")[0],regionMatch=/\/api\/chatsvc\/(emea|amer|apac)\//.exec(target);
                    if(serviceFor(next)==="chat"&&regionMatch&&target.replace(/\/(emea|amer|apac)\//,"/{region}/")===original.replace(/\/(emea|amer|apac)\//,"/{region}/")&&target!==original) {
                        region=regionMatch[1];authenticated("GET",url.replace(/\/chatsvc\/(emea|amer|apac)\//,"/chatsvc/"+region+"/"),null,cb,retried,true);
                    } else cb(c,data,"Đích chuyển vùng không hợp lệ",h);
                } else cb(c,data,e,h);
            });
        });
    }
    function reset() {
        restoring=false;state.retryMs=0;feedPause=0;chatPause=0;autoPause=0;lastPage="";refreshAfterSend=false;
        clearOffice();generation++;chatEpoch++;requests={};refresh="";tokens={};tokenJobs=[];pendingTokens={};tokenBusy=false;device="";profile=null;account="";region="emea";hasMessagePage=false;knownNames={};lastRawChats=[];people={};peoplePending={};photos={};photoPending={};resolving=false;
        mediaToken="";mediaExpires=0;mediaWaiters=[];mediaBusy=false;mediaFailure="";imageResults={};imageQueue=[];imageActive=0;
        io.cancelPoll();io.abortAll();
        state.phase="signedOut";state.profile=null;state.code="";state.chats=[];state.messages=[];state.chatId="";state.messagesMore="";state.chatsMore="";state.loadingChats=false;state.loadingMessages=false;state.sending=false;
    }
    api.signOut=function(){var cleared=!io.clearSession||io.clearSession();reset();status(cleared?"Đã đăng xuất và xóa phiên đã lưu.":"Đã thoát nhưng chưa xóa được phiên trên máy. Kiểm tra bộ nhớ trước khi đóng app.");};
    api.startLogin=function(authority) {
        authority=trim(authority||"organizations");
        if(!/^[a-z0-9][a-z0-9.-]{0,252}$/i.test(authority)||/^(common|consumers)$/i.test(authority)){status("Nhập domain/Tenant hợp lệ hoặc để trống. Chỉ hỗ trợ tài khoản công ty/trường học.");return;}
        reset();tenant=authority;io.saveConfig(CLIENT_ID,tenant);state.phase="requesting";status("Đang xin mã Microsoft…");
        oauth("/oauth2/devicecode",{client_id:CLIENT_ID,resource:"https://api.spaces.skype.com"},function(code,data,error,headers){
            if(code!==200||!data||!data.device_code||!data.user_code){state.phase="signedOut";status(errorText(code,data,error,headers));return;}
            device=data.device_code;state.code=data.user_code;state.phase="waiting";
            var interval=Number(data.interval||5),ttl=Number(data.expires_in||900);
            if(!isFinite(interval)||interval<1)interval=5;if(!isFinite(ttl)||ttl<1)ttl=900;
            pollInterval=Math.max(5,interval)*1000;deadline=io.now()+ttl*1000;
            status("Trên điện thoại/PC khác: mở microsoft.com/devicelogin, nhập mã và xác nhận tài khoản công ty.");io.pollAfter(pollInterval);
        });
    };
    function readProfile(access) {
        // Claims are only display/cache hints from the TLS-protected token response.
        // They never authorize requests; Teams validates the bearer independently.
        var parts=String(access).split("."),claims=parts.length===3?parse(io.decodeBase64Url(parts[1])):null;
        if(!claims||!isGuid(claims.oid)||!isGuid(claims.tid))return null;
        if(claims.tid==="9188040d-6c67-4c5b-b112-36a304b66dad")return {unsupported:true};
        return {id:String(claims.oid),tenantId:String(claims.tid),displayName:claims.name||claims.preferred_username||claims.upn||claims.unique_name||"Tài khoản Teams",mail:claims.preferred_username||claims.upn||claims.unique_name||""};
    }
    function failLogin(code,data,error,headers) {
        var reason=errorText(code,data,error,headers);
        var retry=restoring && (code===0||code===408||code===429||code>=500);
        reset();
        if(retry){
            state.retryMs=Math.max(retryDelay,code===429?cooldown(code,headers)-io.now():0);
            retryDelay=Math.min(60000,retryDelay*2);
            if(io.releaseSession)io.releaseSession();
            if(io.startBackground)io.startBackground();
            reason+=" · Tự kết nối lại sau "+Math.ceil(state.retryMs/1000)+" giây.";
        }
        status(reason);
    }
    function connectServices(candidate) {
        profile=candidate;state.phase="connecting";status("Đang xác nhận dịch vụ chat Teams…");
        authenticated("GET",ROOT+"/api/csa/api/v2/teams/users/me",null,function(code,data,error,headers){
            if(code>=300&&code<400) {
                var found=regionFromLocation(headers.location);
                if(!found){failLogin(code,data,"Microsoft trả về vùng/đích chưa được hỗ trợ.",headers);return;}
                region=found;bootstrap();return;
            }
            if(code===200&&data&&data.chats instanceof Array){finishLogin(data);return;}
            failLogin(code,data,error,headers);
        });
    }
    function bootstrap(savedRegion) {
        authenticated("GET",ROOT+"/api/csa/"+region+"/api/v2/teams/users/me",null,function(c,data,e,h){
            if(savedRegion&&((c>=300&&c<400)||c===404)){connectServices(profile);return;}
            if(c!==200||!data||!(data.chats instanceof Array)){failLogin(c,data,e,h);return;}
            finishLogin(data);
        });
    }
    function finishLogin(data) {
        if(!profile||!profile.id){failLogin(0,null,"Không xác định được tài khoản",{});return;}
        // Do not expose even cached messages until an authenticated chat-service response succeeds.
        restoring=false;retryDelay=5000;state.retryMs=0;state.profile=profile;state.phase="ready";account="native2|"+CLIENT_ID+"|"+(profile.tenantId||tenant)+"|"+profile.id;
        var previousTags=api.local("tags",[]);
        for(var ti=0;ti<previousTags.length;ti++)mentionMap[previousTags[ti].key]=previousTags[ti];
        mentionDirty=true;flushTags();
        var cached=parse(io.loadCache(account,"chats"));if(cached instanceof Array)state.chats=cached;
        var storedPeople=parse(io.loadCache(account,"people"));if(storedPeople&&typeof storedPeople==="object")people=storedPeople;
        if(io.primeHistory&&data.chats.length)tokenFor("chat",false,function(access,error,code,h){
            if(code===429)chatPause=cooldown(code,h);
        });
        setChats(data.chats);persist();resolvePeople();if(io.startBackground&&!state.persistenceError)io.startBackground();
        status("Đã kết nối Teams: "+profile.displayName+(state.persistenceError?" — không lưu được phiên, hãy kiểm tra bộ nhớ.":""));
    }
    api.pollLogin=function() {
        if(state.phase!=="waiting")return;
        if(io.now()>=deadline){reset();status("Mã hết hạn. Hãy đăng nhập lại.");return;}
        oauth("/oauth2/token",{client_id:CLIENT_ID,grant_type:"urn:ietf:params:oauth:grant-type:device_code",code:device},function(code,data,error,headers){
            if(code===200&&storeToken("spaces",data)) {
                device="";state.code="";
                if(!refresh){failLogin(0,null,"Microsoft chưa cấp phiên có thể dùng cho dịch vụ chat. Hãy đăng nhập lại.",{});return;}
                establish(data.access_token);return;
            }
            var why=data&&data.error;
            if(why==="authorization_pending"||why==="slow_down"||code===429) {
                if(why==="slow_down")pollInterval+=5000;
                io.pollAfter(Math.max(pollInterval,Number(headers["retry-after"]||0)*1000||0));return;
            }
            failLogin(code,data,error,headers);
        });
    };
    function establish(access) {
                var candidate=readProfile(access);
                if(candidate&&candidate.unsupported){failLogin(0,null,"Chỉ hỗ trợ tài khoản Microsoft 365 công ty/trường học.",{});return;}
                if(candidate){connectServices(candidate);return;}
                state.phase="loadingProfile";status("Đang xác nhận thông tin tài khoản…");
                authenticated("GET","https://graph.microsoft.com/v1.0/me?$select=id,displayName,mail,userPrincipalName",null,function(c,me,e,h){
                    if(c!==200||!me||!isGuid(me.id)){failLogin(c,me,e,h);return;}
                    connectServices({id:String(me.id),displayName:me.displayName||me.userPrincipalName||"Tài khoản Teams",mail:me.mail||me.userPrincipalName||"",tenantId:tenant});
                });return;
    }
    function mri(member) {
        var value=String(member.mri||member.userMri||member.id||member.objectId||member.userId||member.skypeId||"");
        if(/^\d+:/.test(value))return value;
        if(/^(orgid:|live:|teamsvisitor:)/.test(value))return "8:"+value;
        return isGuid(value)?"8:orgid:"+value:value;
    }
    function personName(member) {
        var id=mri(member),p=people["$"+id]||{};
        return p.displayName||member.displayName||member.name||knownNames["$"+id]||knownNames["$"+id.replace(/^8:orgid:/,"")]||"";
    }
    function imageFor(id,name) {
        id=String(id||"");
        return photos["$"+id]||(io.avatar?io.avatar(name||"?",id):"");
    }
    function resolvePeople() {
        if(!io.enrichProfiles||!profile||resolving)return;
        var ids=[];
        for(var i=0;i<lastRawChats.length&&ids.length<100;i++){
            var members=lastRawChats[i].members||[];
            for(var j=0;j<members.length&&ids.length<100;j++){
                var id=mri(members[j]);if(!/^8:[^\s<>"']{1,240}$/.test(id)||id.toLowerCase()===("8:orgid:"+profile.id).toLowerCase()||peoplePending["$"+id])continue;
                peoplePending["$"+id]=true;ids.push(id);
            }
        }
        if(!ids.length)return;
        resolving=true;var remaining=3;
        var paths=["fetchShortProfile?isMailAddress=false&canBeSmtpAddress=false&enableGuest=true&includeIBBarredUsers=true&skypeTeamsInfo=true&includeBots=true","fetchFederated","fetchTflConsumers?edEnabled=false&includeDisabledAccounts=true"];
        for(var k=0;k<paths.length;k++)authenticated("POST",ROOT+"/api/mt/"+region+"/beta/users/"+paths[k],JSON.stringify(ids),function(code,data,error,headers){
            var rows=data instanceof Array?data:data&&(data.value||data.resolvedUsers||data.users)||[];
            if(code===200&&rows instanceof Array)for(var n=0;n<rows.length;n++){
                var p=rows[n],id=mri(p),name=p.displayName||p.fullName||trim((p.givenName||"")+" "+(p.surname||""));
                if(id&&name)people["$"+id]={displayName:name,upn:p.userPrincipalName||(people["$"+id]||{}).upn||""};
            }
            if(--remaining===0){resolving=false;io.saveCache(account,"people",JSON.stringify(people));setChats(lastRawChats);decorateMessages();notify();resolvePeople();}
        });
    }
    function photoUrl(id) {
        return ROOT+"/api/mt/"+region+"/beta/users/"+encodeURIComponent(profile.id)+"/profilepicturev2/"+encodeURIComponent(id)+"?size=HR128x128";
    }
    function loadPhoto(id,name) {
        if(io.photosEnabled&&!io.photosEnabled())return;
        if(!io.enrichProfiles||!/^8:[^\s<>"']{1,240}$/.test(id)||photoPending["$"+id])return;
        photoPending["$"+id]=true;
        var url=photoUrl(id);
        var cached=io.cachedAvatar?io.cachedAvatar(url):"";if(cached){photos["$"+id]=cached;return;}
        authenticated("GET",url,null,function(code,data){
            if(code===200&&data&&/^file:\/\//.test(data.avatar||"")){photos["$"+id]=data.avatar;
                io.saveCache(account,"portrait:"+id.toLowerCase(),data.avatar);
                for(var i=0;i<state.chats.length;i++){
                    var row=state.chats[i],ids=row.faceIds||[];
                    if(ids.indexOf(id)<0)continue;
                    row.faces=[];
                    for(var j=0;j<ids.length;j++)if(photos["$"+ids[j]])row.faces.push(photos["$"+ids[j]]);
                    row.avatar=row.faces[0];state.chatRevision++;
                    if(row.unread&&io.observeChat)io.observeChat(account,{iconOnly:true,faces:row.faces,group:row.type==="group",id:row.id,title:row.title,preview:row.preview,timestamp:timestamp(row.time),stamp:row.stamp},false);
                }
                for(i=0;i<state.messages.length;i++){
                    var msg=state.messages[i];
                    if(msg.quotePeer===id){msg.quoteAvatar=data.avatar;state.messageRevision++;}
                    if(msg.senderId===id){msg.avatar=data.avatar;state.messageRevision++;}
                }
                notify();}
        });
    }
    function decorateMessages(onlyUrl) {
        state.messageRevision++;
        var originals={};
        if(!onlyUrl)for(var n=0;n<state.messages.length;n++)originals["$"+state.messages[n].id]=state.messages[n];
        for(var i=0;i<state.messages.length;i++){
            var m=state.messages[i],p=people["$"+m.senderId];
            if(onlyUrl){
                var found=false;
                for(var x=0;m.images&&x<m.images.length;x++)if(m.images[x].url===onlyUrl){found=true;break;}
                if(!found)continue;
            }
            if(!onlyUrl&&(m.quoteId||m.quoteText||m.quoteName)){
                var original=m.quoteId&&originals["$"+m.quoteId];
                if(original){
                    m.quotePeer=original.senderId;
                    m.quoteName=original.sender;
                    m.quoteText=original.text||original.fileName||(original.images&&original.images.length?"[Ảnh]":m.quoteText);
                }
                var author=people["$"+m.quotePeer];
                m.quoteName=author&&author.displayName||m.quoteName||"Tin nhắn gốc";
                m.quoteText=m.quoteText||"Chưa tải nội dung tin gốc";
                m.quoteAvatar=imageFor(m.quotePeer||m.quoteName,m.quoteName);
                if(m.quotePeer)loadPhoto(m.quotePeer,m.quoteName);
            }
            if(p)m.sender=p.displayName;
            m.avatar=imageFor(m.senderId,m.sender);m.mine=String(m.senderId).toLowerCase()===("8:orgid:"+profile.id).toLowerCase();
            var images=m.images instanceof Array?m.images:[];
            for(var j=0;j<images.length;j++) {
                var image=images[j],result=imageResults["$"+image.url],cached=io.cachedChatImage?io.cachedChatImage(account,image.url):"";
                if(io.cachedChatImage&&result&&result.source&&!cached){delete imageResults["$"+image.url];result=null;}
                image.source=cached||result&&result.source||"";
                image.status=image.source?"ready":result?result.status:"pending";
                image.width=result&&result.width||image.width||0;image.height=result&&result.height||image.height||0;
            }
            m.images=images;m.imagesJson=images.length?JSON.stringify(images):"[]";
        }
    }
    function imageToken(cb) {
        if(mediaToken&&mediaExpires>io.now()){cb(mediaToken,"");return;}
        if(mediaFailure){cb("",mediaFailure);return;}
        mediaWaiters.push(cb);if(mediaBusy)return;mediaBusy=true;
        authenticated("POST",ROOT+"/api/authsvc/v1.0/authz","",function(code,data,error,headers){
            var value=data&&(data.tokens||data.skypeToken||data.skypetoken),token=typeof value==="string"?value:value&&(value.skypeToken||value.skypetoken),ttl=Number(value&&value.expiresIn||3600);
            if(code===200&&typeof token==="string"&&/^[A-Za-z0-9._~-]{1,16384}$/.test(token)){
                mediaToken=token;mediaExpires=io.now()+Math.max(1,Math.min(isFinite(ttl)?ttl:3600,86400)-60)*1000;
            }else {mediaToken="";mediaFailure="Không xác thực được ảnh Teams";}
            var callbacks=mediaWaiters;mediaWaiters=[];mediaBusy=false;
            for(var i=0;i<callbacks.length;i++)callbacks[i](mediaToken,mediaFailure);
        });
    }
    function pumpImages() {
        if(state.phase!=="ready"||!state.chatId)return;
        while(imageActive<2&&imageQueue.length)startImage(imageQueue.shift());
    }
    function startImage(job) {
        var epoch=chatEpoch;imageActive++;imageResults["$"+job.url]={status:"loading"};
        decorateMessages(job.url);notify();
        imageToken(function(token,error){
            if(epoch!==chatEpoch)return;
            if(!token||!io.sendImage){finish(null);return;}
            var id=++serial,session=generation;
            requests[id]=function(code,text,error,headers){
                if(session!==generation||epoch!==chatEpoch)return;
                if(code===401&&!job.retried){
                    mediaToken="";mediaExpires=0;job.retried=true;imageActive--;imageQueue.unshift(job);pumpImages();return;
                }
                if(!job.preview&&(code===404||code===413||code===415||(!code&&/image|large|size|writ/i.test(error||"")))){
                    var smaller=job.url.replace(/\/views\/[^?]+/,"/views/imgt1");
                    if(smaller!==job.url&&chatImageUrl(smaller)){
                        job.preview=smaller;imageActive--;imageQueue.unshift(job);pumpImages();return;
                    }
                }
                var data=parse(text);finish(code===200&&data&&/^file:\/\//.test(data.image||"")?data:null);
            };
            io.sendImage(id,job.preview||job.url,account,token,job.url);
        });
        function finish(data) {
            imageResults["$"+job.url]=data?{status:"ready",source:data.image,width:data.width||0,height:data.height||0}:{status:"error"};
            imageActive--;decorateMessages(job.url);notify();pumpImages();
        }
    }
    function queueMessageImages(message,retry) {
        var images=message.images||[];
        for(var j=0;j<images.length;j++) {
            var image=images[j],url=chatImageUrl(image.url),result=imageResults["$"+url];
            if(!url||image.source&&(!io.cachedChatImage||io.cachedChatImage(account,url)))continue;
            if(result&&!(retry&&result.status==="error"))continue;
            if(imageQueue.length>=40)break;
            imageResults["$"+url]={status:"queued"};imageQueue.push({url:url,retried:false});
        }
    }
    function loadRecentImages() {
        for(var i=state.messages.length-1;i>=Math.max(0,state.messages.length-20);i--)queueMessageImages(state.messages[i],false);
        pumpImages();
    }
    api.loadMessageImages=function(id) {
        if(state.phase!=="ready"||!state.chatId)return;
        mediaFailure="";
        for(var i=0;i<state.messages.length;i++)if(state.messages[i].id===id)queueMessageImages(state.messages[i],true);
        decorateMessages();notify();pumpImages();
    };
    function setChats(raw) {
        if(io.trace)io.trace("chat-list-start");
        lastRawChats=raw;var rows=[];
        var baseline=Number(io.loadCache(account,"feedThrough"))||0,through=baseline;
        for(var i=0;i<raw.length;++i) {
            var c=raw[i];if(c.isConversationDeleted||!validChatId(c.id))continue;
            var members=c.members||[],names=[],title=c.title||c.topic||"",last=c.lastMessage||{};
            var other="";
            for(var j=0;j<members.length;++j)if(mri(members[j]).toLowerCase()!==("8:orgid:"+profile.id).toLowerCase()) {var name=personName(members[j]);if(name)names.push(name);if(!other)other=mri(members[j]);}
            if(!title||title==="Direct Chat"||title==="Group Chat"||title.indexOf("Group (")===0)title=names.join(", ")||(!c.isLastMessageFromMe&&(last.imDisplayName||last.imdisplayname))||(c.isOneOnOne?"Chat riêng":"Chat nhóm");
            var row={id:c.id,title:title,preview:messageText(last)||(messageImages(last).length?"[Ảnh]":""),time:messageTime(last),type:c.isOneOnOne?"oneOnOne":"group",avatar:imageFor(other||c.id,title),person:other};
            if(c.isOneOnOne && other)row.callUser=(people["$"+other]||{}).upn||"";
            var ids=[],faces=[],sender=senderIdentity(last);
            if(c.isOneOnOne && other)ids.push(other);
            else {
                if(sender && sender.toLowerCase()!==("8:orgid:"+profile.id).toLowerCase())ids.push(sender);
                for(var a=0;a<members.length && ids.length<4;a++){
                    var memberId=mri(members[a]);
                    if(memberId && memberId.toLowerCase()!==("8:orgid:"+profile.id).toLowerCase() && ids.indexOf(memberId)<0)ids.push(memberId);
                }
            }
            for(var b=0;b<ids.length;b++){
                var peer=ids[b],ref="$"+peer;
                if(!Object.prototype.hasOwnProperty.call(photos,ref) && io.cachedAvatar && (!io.photosEnabled || io.photosEnabled()))
                    photos[ref]=io.cachedAvatar(photoUrl(peer))||"";
                if(photos[ref])faces.push(photos[ref]);
            }
            row.faceIds=ids;
            if(faces.length)row.avatar=faces[0];
            row.own=!!c.isLastMessageFromMe||String(last.from||"").toLowerCase().indexOf("8:orgid:"+profile.id.toLowerCase())!==-1;
            rememberTag(c.id,title,last,false);
            row.faces=faces;row.stamp=String(last.id||row.time||"");
            rows.push(row);if(state.chatId===c.id)state.chatTitle=title;
            through=Math.max(through,timestamp(row.time));
            if(io.observeChat)row.unread=!!io.observeChat(account,{baseline:baseline,faces:faces,group:!c.isOneOnOne,id:c.id,title:title,preview:row.preview,timestamp:timestamp(row.time),stamp:String(last.id||row.time||""),own:!!c.isLastMessageFromMe||String(last.from||"").toLowerCase().indexOf("8:orgid:"+profile.id.toLowerCase())!==-1},state.chatId===c.id&&(!io.isForeground||io.isForeground()));
        }
        if(through>baseline)io.saveCache(account,"feedThrough",String(through));
        rows.sort(function(a,b){return timestamp(b.time)-timestamp(a.time);});
        // Bound profile requests, prioritising the most recent senders.
        var requested={},budget=24;
        for(var n=0;n<Math.min(rows.length,24) && budget;n++){
            var peers=rows[n].faceIds;
            for(var z=0;z<peers.length && budget;z++){
                if(requested["$"+peers[z]])continue;
                requested["$"+peers[z]]=true;
                budget--;loadPhoto(peers[z],rows[n].title);
            }
        }
        flushTags();state.chats=rows;state.chatRevision++;state.chatsMore="";
        io.saveCache(account,"chats",JSON.stringify(rows));
        if(io.trace)io.trace("chat-list-ready");
    }
    api.refreshChats=function() {
        if(state.phase!=="ready"||state.loadingChats||io.now()<feedPause)return;
        state.loadingChats=true;notify();
        authenticated("GET",ROOT+"/api/csa/"+region+"/api/v2/teams/users/me",null,function(code,data,error,headers){
            state.loadingChats=false;feedPause=cooldown(code,headers);
            if(code!==200||!data||!(data.chats instanceof Array)){status(errorText(code,data,error,headers));return;}
            setChats(data.chats);previewLatest();resolvePeople();status("Đã tải "+state.chats.length+" hội thoại.");
        });
    };
    var warmed={},warming=false,warmPause=0,calendarStarted=false;
    // One idle request at a time. Never mark a prefetched conversation read.
    api.warmNext=function(){
        if(state.phase!=="ready"||state.chatId||state.scanning||state.officeBusy||warming||
           io.now()<Math.max(chatPause,warmPause,feedPause)||state.loadingChats)return;
        if(!calendarStarted){
            calendarStarted=true;
            api.browse("calendar","","","",false,calendarRange(io.now(),0));
            return;
        }
        var c=null;
        for(var i=0;i<Math.min(state.chats.length,10);i++){
            var row=state.chats[i];
            if(warmed["$"+row.id]!==row.stamp){c=row;break;}
        }
        if(!c)return;
        warming=true;
        var epoch=chatEpoch;
        authenticated("GET",messagesUrl(c.id,0),null,function(code,data,e,h){
            warming=false;
            warmPause=cooldown(code,h);
            if(code===429)chatPause=warmPause;
            if(code>=400&&code<500&&code!==429){warmed["$"+c.id]=c.stamp;if(code===401)warmPause=io.now()+60000;}
            if(code!==200||!data||!(data.messages instanceof Array))return;
            if(state.chatId===c.id||epoch!==chatEpoch)return;
            cachePreview(c,data.messages);
            flushTags();notify();
        });
    };
    function cachePreview(c,list){
        var rows=[];
        for(var i=0;i<list.length;i++){
            var m=list[i],kind=m.messagetype||m.messageType||"";
            rememberTag(c.id,c.title,m,false);
            if(m.id&&String(m.id)!=="-1"&&supportedMessage(m,kind))
                rows.push(normalizedMessage(m));
        }
        warmed["$"+c.id]=c.stamp;
        if(rows.length)io.saveCache(account,"preview:"+c.id,JSON.stringify(mergeMessages([],rows).slice(-10)));
    }
    function messagesUrl(id,end) {return ROOT+"/api/chatsvc/"+region+"/v1/users/ME/conversations/"+encodeURIComponent(id)+"/messages?pageSize=10&view=msnp24Equivalent"+(end?"&endTime="+end:"");}
    // Surface a newer CSA message while the full history request is in flight.
    // Same-id edits, deletions and read receipts remain authoritative on the chat endpoint.
    function previewLatest(){
        if(!state.chatId)return;
        for(var i=0;i<lastRawChats.length;i++){
            var c=lastRawChats[i];
            if(c.id!==state.chatId||c.isConversationDeleted)continue;
            var m=c.lastMessage||{},kind=m.messagetype||m.messageType||"";
            var rows=state.messages,t=timestamp(messageTime(m));
            if(!m.id||String(m.id)==="-1"||!t||!m.from||(!m.content&&!m.attachments&&!m.properties)||
               !supportedMessage(m,kind)||
               (rows.length&&timestamp(rows[rows.length-1].time)>=t))return;
            for(var j=0;j<rows.length;j++)if(rows[j].id===String(m.id))return;
            state.messages=rows.slice(-499).concat([normalizedMessage(m)]);
            decorateMessages();return;
        }
    }
    api.openChat=function(item) {
        if(state.phase!=="ready"||!validChatId(item.id))return;
        lastPage="";refreshAfterSend=false;chatEpoch++;hasMessagePage=false;state.chatId=item.id;state.chatTitle=item.title;state.messages=[];state.messagesMore="";state.loadingMessages=false;
        imageQueue=[];imageActive=0;imageResults={};
        var cached=parse(io.loadCache(account,"preview:"+item.id))||parse(io.loadCache(account,"messages:"+item.id));
        if(cached instanceof Array)state.messages=cached.slice(-10);
        var before=state.messages;
        previewLatest();
        if(before===state.messages)decorateMessages();
        if(io.now()<chatPause)notify();else api.refreshMessages(false);
        for(var n=Math.max(0,state.messages.length-20);n<state.messages.length;n++)loadPhoto(state.messages[n].senderId,state.messages[n].sender);
        if(io.enrichProfiles&&item.person)loadPhoto(item.person,item.title);
        loadRecentImages();
    };
    api.closeChat=function(){if(attachmentJob)api.cancelFile();chatEpoch++;imageQueue=[];imageActive=0;imageResults={};hasMessagePage=false;state.chatId="";state.messages=[];state.messagesMore="";state.loadingMessages=false;notify();};
    api.refreshMessages=function(more) {
        if(state.phase!=="ready"||!state.chatId||state.loadingMessages||io.now()<chatPause)return;
        var id=state.chatId,epoch=chatEpoch,url=more?state.messagesMore:messagesUrl(id,0),oldEnd=0;
        if(!url)return;
        if(more){var bound=/[?&]endTime=(\d+)/.exec(url);oldEnd=bound?Number(bound[1]):0;}
        state.loadingMessages=true;notify();
        authenticated("GET",url,null,function(code,data,error,headers){
            if(id!==state.chatId||epoch!==chatEpoch)return;
            state.loadingMessages=false;autoPause=cooldown(code,headers);chatPause=code===429?autoPause:0;
            if(refreshAfterSend){refreshAfterSend=false;if(!chatPause)api.refreshMessages(false);}
            if(code!==200||!data||!(data.messages instanceof Array)){status(errorText(code,data,error,headers));return;}
            if(!more){
                var signature=JSON.stringify(data.messages);
                if(signature===lastPage&&(!io.isForeground||io.isForeground())){notify();return;}
                lastPage=io.isForeground&&!io.isForeground()?"":signature;
            }
            var rows=[],oldest=0;
            for(var i=0;i<data.messages.length;++i) {
                var m=data.messages[i];rememberTag(id,state.chatTitle,m,false);var time=timestamp(messageTime(m)),kind=m.messagetype||m.messageType||"";
                if(time>0&&(!oldest||time<oldest))oldest=time;
                if(m.id&&String(m.id)!=="-1"&&supportedMessage(m,kind)) {
                    var normalized=normalizedMessage(m);rows.push(normalized);
                    var actor=/^8:orgid:(.+)$/.exec(normalized.senderId);
                    if(actor&&(m.imdisplayname||m.imDisplayName))knownNames["$"+actor[1]]=normalized.sender;
                    knownNames["$"+normalized.senderId]=normalized.sender;
                    if(io.enrichProfiles)loadPhoto(normalized.senderId,normalized.sender);
                }
            }
            flushTags();state.messages=mergeMessages(state.messages,rows);decorateMessages();
            if(more||!hasMessagePage)state.messagesMore=data.messages.length>=10&&oldest>1&&(!oldEnd||oldest<oldEnd)?messagesUrl(id,oldest-1):"";
            hasMessagePage=true;if(state.messages.length>=500)state.messagesMore="";
            if(!more&&io.markChatRead&&(!io.isForeground||io.isForeground())) {
                var through=0;for(var r=0;r<rows.length;r++)through=Math.max(through,timestamp(rows[r].time));
                if(through>0){
                    io.markChatRead(account,id,through);
                    for(var k=0;k<state.chats.length;k++){
                        var chat=state.chats[k];
                        if(chat.id===id&&chat.unread&&timestamp(chat.time)<=through){
                            chat.unread=false;state.chatRevision++;break;
                        }
                    }
                }
            }
            if(!more){
                for(var ci=0;ci<state.chats.length;ci++)if(state.chats[ci].id===id)warmed["$"+id]=state.chats[ci].stamp;
            }
            io.saveCache(account,"preview:"+id,JSON.stringify(state.messages.slice(-10)));
            io.saveCache(account,"messages:"+id,JSON.stringify(state.messages));status("Đã tải "+state.messages.length+" tin.");
            loadRecentImages();
        });
    };
    api.sendMessage=function(text,job,ref) {
        if(attachmentJob && state.fileBusy && attachmentJob!==job)return;
        text=trim(text);if(state.phase!=="ready"||!state.chatId||state.sending||!text)return;
        if(text.length>6000){status("Tối đa 6.000 ký tự. Hãy chia tin thành đoạn ngắn hơn.");return;}
        var id=state.chatId,clientId=String(Math.max(io.now(),lastClientId+1));lastClientId=Number(clientId);
        var now=utcString(io.now()),payload={id:"-1",type:"Message",conversationid:id,from:"8:orgid:"+profile.id,composetime:now,originalarrivaltime:now,content:replyMarkup(ref)+escapeHtml(text),messagetype:"RichText/Html",contenttype:"Html",imdisplayname:profile.displayName,clientmessageid:clientId,properties:{importance:"",subject:null,title:"",cards:"[]",links:"[]",mentions:"[]",files:"[]",format_variant:"TEAMS"},amsreferences:[],post_type:"Standard",cross_post_channels:[]};
        payload.conversation_link=messagesUrl(id,0).split("?")[0].replace(/\/messages$/,"");payload.call_id="";payload.state=0;payload.version="0";payload.properties.onbehalfof=null;payload.properties.policy_violation=null;
        var body=JSON.stringify(payload);if(utf8Length(body)>24000){status("Tin quá lớn sau mã hóa. Hãy chia nhỏ nội dung.");return;}
        state.sending=true;status("Đang gửi…");
        authenticated("POST",messagesUrl(id,0).split("?")[0],body,function(code,data,error,headers){
            state.sending=false;
            if(code<200||code>=300||(data&&(data.error||data.errorCode))||(code===200&&(!data||typeof data!=="object"||data instanceof Array))){status(code===0?"Chưa xác định tin đã gửi chưa. Làm mới trước khi thử lại. "+errorText(code,data,error,headers):errorText(code,data,error,headers));if(job){if(job===attachmentJob)attachmentEnd("Chưa xác nhận gửi. Kiểm tra chat và OneDrive.");}else io.sent(false,id,text);return;}
            var created=data&&(data.MessageResource||data.message||data);
            if(created&&created.id&&String(created.id)!=="-1"&&state.chatId===id){state.messages=mergeMessages(state.messages,[normalizedMessage(created)]);state.messageRevision++;io.saveCache(account,"preview:"+id,JSON.stringify(state.messages.slice(-10)));io.saveCache(account,"messages:"+id,JSON.stringify(state.messages));}
            if(job){
                if(job===attachmentJob)attachmentEnd("Đã gửi liên kết OneDrive.");
            }else{
                if(trim(api.draft(id))===text)api.saveDraft(id,"");
                io.sent(true,id,text);
            }
            status("Máy chủ đã nhận yêu cầu gửi. Đang làm mới để xác nhận nội dung.");
            if(state.chatId===id){
                if(state.loadingMessages)refreshAfterSend=true;else api.refreshMessages(false);
            }
        });
    };
    api.pollMessages=function(){
        if(!state.sending&&io.now()>=autoPause)api.refreshMessages(false);
    };
    api.tick=function(){if(state.phase==="ready"&&!state.sending){if(state.chatId)api.refreshMessages(false);api.refreshChats();}};
// All personal state is scoped by the existing tenant + account cache key.
    api.local=function(key, fallback) {
        if(!account || state.phase!=="ready")return fallback;
        var raw=io.loadCache(account,"local19:"+key);
        if(!raw)return fallback;
        try{return JSON.parse(raw);}catch(e){return fallback;}
    };
    api.store=function(key,value) {
        if(!account || state.phase!=="ready")return false;
        return io.saveCache(account,"local19:"+key,JSON.stringify(value));
    };
    api.draft=function(id){return api.local("draft:"+id,"");};
    api.saveDraft=function(id,value){
        return validChatId(id) && api.store("draft:"+id,String(value));
    };
    api.toggleSaved=function(id,message){
        var key="saved:"+id,items=api.local(key,{}),ref="$"+message.id;
        if(items[ref])delete items[ref];
        else items[ref]={id:message.id,text:message.text,sender:message.sender,time:message.time,
                         mine:!!message.mine,reactions:message.reactions||"",avatar:message.avatar,quoteName:message.quoteName,quoteText:message.quoteText,quoteAvatar:message.quoteAvatar,filesJson:message.filesJson,fileName:message.fileName,imagesJson:message.imagesJson||"[]"};
        return api.store(key,items)===false?null:items;
    };
    api.toggle=function(key,id){
        var data=api.local(key,{}),k="$"+id;
        if(data[k])delete data[k];else data[k]=true;
        return api.store(key,data)===false?api.local(key,{}):data;
    };
    var officeSerial=0, attachmentJob=null,mentionDirty=false,mentionMap={};
    function graph(method,path,body,cb){
        if(state.phase!=="ready")return;
        authenticated(method,GRAPH+path,body?JSON.stringify(body):"",cb,method==="PUT");
    }
    function officeError(code,data,error,headers){
        return errorText(code,data,error,headers||{}).slice(0,300);
    }
    function beginOffice(){
        state.officeBusy=true;state.officeStatus="Đang tải Microsoft 365…";notify();return ++officeSerial;
    }
    function finishOffice(serial,text,rows){
        if(serial!==officeSerial)return;
        if(rows){state.officeRows=rows;state.officeRevision++;}
        state.officeStatus=text;state.officeBusy=false;notify();
    }
    function rememberTag(chat,title,m,channel){
        if(!profile||!m.id||m.id==="-1")return;
        var key="$"+chat+"|"+m.id,old=mentionMap[key];
        if(!tagged(m,profile.id)){
            if(old&&(m.deletedDateTime||m.messagetype==="Control/MessageDelete"||m.mentions||(m.properties||{}).mentions)){
                delete mentionMap[key];mentionDirty=true;
            }
            return;
        }
        var sender=channel?(((m.from||{}).user||{}).displayName||"Teams"):(m.imdisplayname||m.imDisplayName||"Teams");
        var item={key:key,chat:chat,id:String(m.id),title:title,sender:sender,
            time:messageTime(m)||m.createdDateTime||"",url:channel?(m.webUrl||""):"",
            channel:!!channel,seen:old?old.seen:false,
            text:(channel?channelText(m):messageText(m)).slice(0,600)};
        if(!old||JSON.stringify(item)!==JSON.stringify(old)){mentionMap[key]=item;mentionDirty=true;}
    }
    function flushTags(){
        if(!mentionDirty)return;
        var rows=[];
        for(var k in mentionMap)if(mentionMap.hasOwnProperty(k))rows.push(mentionMap[k]);
        rows.sort(function(a,b){return timestamp(b.time)-timestamp(a.time);});
        rows=rows.slice(0,200);mentionMap={};state.tagCount=0;
        for(var i=0;i<rows.length;i++){mentionMap[rows[i].key]=rows[i];if(!rows[i].seen)state.tagCount++;}
        state.tags=rows;state.tagsRevision++;mentionDirty=false;api.store("tags",rows);
    }
    api.readTag=function(key){
        for(var k in mentionMap)if(mentionMap.hasOwnProperty(k)&&(!key||k===key))mentionMap[k].seen=true;
        mentionDirty=true;flushTags();notify();
    };
    api.scanTags=function(){
        if(state.scanning||state.phase!=="ready")return;
        var chats=state.chats.slice(0,10),n=0,failed=0;
        state.scanning=true;
        function scan(){
            if(n>=chats.length){
                state.scanning=false;state.scanStatus="Đã kiểm tra "+(n-failed)+"/"+chats.length+" chat gần nhất.";flushTags();notify();return;
            }
            var c=chats[n++];
            state.scanStatus="Đang tìm lượt nhắc "+n+"/"+chats.length;notify();
            authenticated("GET",messagesUrl(c.id,0),null,function(code,data,e,h){
                if(code===200&&data&&data.messages instanceof Array){
                    for(var i=0;i<data.messages.length;i++)rememberTag(c.id,c.title,data.messages[i],false);
                    flushTags();
                }else {
                    failed++;
                    if(code===429||code===401||code===403||!code){
                        state.scanning=false;state.scanStatus=officeError(code,data,e,h);notify();return;
                    }
                }
                scan();
            });
        }
        scan();
    };
    api.browse=function(kind,team,channel,title,expanded,range){
        state.calendarMore=false;
        if(kind==="calendar")calendarStarted=true;
        var paths={calendar:"me/calendarView?startDateTime="+encodeURIComponent(utcString(range?range.start:io.now()-3600000))+"&endDateTime="+encodeURIComponent(utcString(range?range.end:io.now()+7*86400000))+"&$orderby=start/dateTime&$top="+(range?(range.end-range.start<90000000?100:1000):expanded?50:10)+"&$select=subject,start,end,onlineMeeting,isCancelled,isAllDay,location",
            teams:"me/joinedTeams",presence:"me/presence"};
        if(kind==="channels"&&isGuid(team))paths.channels="teams/"+team+"/channels";
        if(kind==="posts"&&isGuid(team)&&graphPart(channel))paths.posts="teams/"+team+"/channels/"+graphPart(channel)+"/messages?$top=30";
        if(!paths[kind])return;
        var seq=beginOffice();
        graph("GET",paths[kind],null,function(code,data,e,h){
            if(seq!==officeSerial)return;
            if(code!==200||!data)return finishOffice(seq,officeError(code,data,e,h),[]);
            var rows=[],list=data.value||[];
            if(kind==="presence"){
                rows.push({title:profile.displayName,detail:data.availability+" · "+data.activity});
                for(var j=0;j<state.chats.length&&rows.length<11;j++){
                    var c=state.chats[j],oid=(c.person||"").replace(/^8:orgid:/i,"");
                    if(c.type==="oneOnOne"&&isGuid(oid))rows.push({title:c.title,detail:"Chạm để xem trạng thái",oid:oid});
                }
            }
            for(var i=0;i<list.length;i++){
                var v=list[i];
                if(kind==="calendar"&&!v.isCancelled){
                    var start=graphTime(v.start),end=graphTime(v.end);
                    rows.push({title:v.subject||"Lịch hẹn",start:start,end:end>start?end:start+1800000,
                        allDay:!!v.isAllDay,place:(v.location||{}).displayName||"",url:(v.onlineMeeting||{}).joinUrl||""});
                }else if(kind==="teams")rows.push({title:v.displayName,detail:v.description||"Xem kênh",team:v.id});
                else if(kind==="channels")rows.push({title:v.displayName,detail:v.description||"Xem bài đăng",team:team,channel:v.id});
                else if(kind==="posts"){
                    rememberTag(channel,title,v,true);
                    rows.push({title:(((v.from||{}).user||{}).displayName||"Teams")+" · "+displayTime(v.createdDateTime),
                        detail:channelText(v).slice(0,1200),url:v.webUrl||""});
                }
            }
            state.calendarMore=kind==="calendar"&&!expanded&&!!data["@odata.nextLink"];
            flushTags();finishOffice(seq,rows.length?rows.length+" mục"+(data["@odata.nextLink"]?" · Còn dữ liệu trên Teams":""):"Không có dữ liệu",rows);
        });
    };
    api.presence=function(oid){
        if(!isGuid(oid))return;
        var seq=beginOffice();
        graph("GET","users/"+oid+"/presence",null,function(code,data,e,h){
            if(seq!==officeSerial)return;
            if(code!==200||!data)return finishOffice(seq,officeError(code,data,e,h));
            for(var i=0;i<state.officeRows.length;i++)if(state.officeRows[i].oid===oid)
                state.officeRows[i].detail=data.availability+" · "+data.activity;
            finishOffice(seq,"Đã cập nhật trạng thái");
        });
    };
    api.newChatForm=function(){finishOffice(++officeSerial,"",[]);};
    api.createChat=function(upn){
        upn=trim(upn);
        if(!callLink(upn,false)||!profile||!isGuid(profile.id)||state.officeBusy)return;
        function member(id){return {"@odata.type":"#microsoft.graph.aadUserConversationMember",roles:["owner"],
            "user@odata.bind":GRAPH+"users('"+id+"')"};}
        var seq=beginOffice();
        graph("POST","chats",{chatType:"oneOnOne",members:[member(profile.id),member(upn)]},function(code,data,e,h){
            if((code!==201&&code!==200)||!data||!validChatId(data.id))return finishOffice(seq,officeError(code,data,e,h));
            finishOffice(seq,"Mở cuộc trò chuyện",[{title:upn,detail:"Chạm để mở",chat:data.id,callUser:upn}]);
            api.refreshChats();
        });
    };
    api.syncRead=function(){
        var seq=beginOffice();
        graph("GET","me/chats?$top=50&$select=id,viewpoint",null,function(code,data,e,h){
            if(seq!==officeSerial)return;
            if(code!==200||!data||!data.value)return finishOffice(seq,officeError(code,data,e,h));
            var times={},count=0;
            for(var i=0;i<data.value.length;i++){
                var c=data.value[i],t=timestamp((c.viewpoint||{}).lastMessageReadDateTime);
                if(t)times["$"+c.id]=t;
            }
            for(i=0;i<state.chats.length;i++){
                var row=state.chats[i],read=times["$"+row.id];
                if(!read||!timestamp(row.time))continue;
                row.unread=read<timestamp(row.time)&&!row.own;
                io.saveCache(account,"unread:"+row.id,row.unread?"1":"0");
                if(!row.unread&&io.markChatRead)io.markChatRead(account,row.id,read);
                count++;
            }
            state.chatRevision++;io.saveCache(account,"chats",JSON.stringify(state.chats));
            finishOffice(seq,"Đã đồng bộ "+count+" chat từ Microsoft 365",[]);
        });
    };
    api.markRead=function(){
        var id=state.chatId;
        if(!graphPart(id)||!profile)return;
        graph("POST","chats/"+graphPart(id)+"/markChatReadForUser",{user:{id:profile.id,tenantId:profile.tenantId}},function(code,data,e,h){
            if(state.chatId===id)status(code>=200&&code<300?"Đã đánh dấu đọc trên Teams":"Lỗi: "+officeError(code,data,e,h));
        });
    };
    api.react=function(mid,emoji,remove){
        var id=state.chatId;
        if(!graphPart(id)||!graphPart(mid)||["👍","❤️","😂","😮","😢","😡"].indexOf(emoji)<0)return;
        graph("POST","chats/"+graphPart(id)+"/messages/"+graphPart(mid)+"/"+(remove?"unsetReaction":"setReaction"),{reactionType:emoji},function(code,data,e,h){
            if(state.chatId!==id)return;
            if(code<200||code>=300){status("Lỗi: "+officeError(code,data,e,h));return;}
            status("Đã cập nhật cảm xúc");if(state.loadingMessages)refreshAfterSend=true;else api.refreshMessages(false);
        });
    };
    function attachmentEnd(note){
        attachmentJob=null;state.fileBusy=false;state.fileReady=false;state.fileNote=note;
        if(io.dropFile)io.dropFile();notify();
    }
    api.cancelFile=function(){attachmentEnd("");};
    api.prepareFile=function(name){
        var id=state.chatId;
        if(!graphPart(id)||state.fileBusy||!/^Teams10-[a-zA-Z0-9_.-]+$/.test(name))return;
        var job={id:id,name:name,recipients:[]};
        attachmentJob=job;state.fileReady=false;state.fileBusy=true;state.fileNote="Kiểm tra thành viên…";notify();
        graph("GET","chats/"+graphPart(id)+"/members",null,function(code,data,e,h){
            if(job!==attachmentJob)return;
            if(code!==200||!data||!(data.value instanceof Array))return attachmentEnd(officeError(code,data,e,h));
            if(data["@odata.nextLink"]||data.value.length>21)return attachmentEnd("Chỉ hỗ trợ tối đa 20 người nhận.");
            var names=[],self=false;
            for(var i=0;i<data.value.length;i++){
                var member=data.value[i],uid=String(member.userId||"").toLowerCase();
                if(uid===profile.id.toLowerCase()){self=true;continue;}
                if(!isGuid(uid)||!member.tenantId||!profile.tenantId||member.tenantId.toLowerCase()!==profile.tenantId.toLowerCase())
                    return attachmentEnd("Chỉ hỗ trợ thành viên cùng tổ chức đã xác định.");
                job.recipients.push({objectId:uid});
                names.push(member.email||member.displayName||uid);
            }
            if(!self||!names.length)return attachmentEnd("Không xác định được thành viên.");
            state.fileNote="Tải lên OneDrive và cấp quyền đọc cho "+names.join(", ")+". Sau đó gửi liên kết vào chat.";
            state.fileBusy=false;state.fileReady=true;notify();
        });
    };
    api.sendFile=function(){
        var job=attachmentJob;
        if(!job||state.chatId!==job.id||state.sending||!state.fileReady||state.fileBusy)return;
        state.fileReady=false;state.fileBusy=true;state.fileNote="Đang tải lên OneDrive…";notify();
        graph("PUT","me/drive/root:/"+job.name+":/content",null,function(code,data,e,h){
            if(job!==attachmentJob)return;
            if((code!==200&&code!==201)||!data||!graphPart(data.id)||!/^https:\/\/[a-z0-9.-]+\.sharepoint\.com\//i.test(data.webUrl||""))
                return attachmentEnd("Kiểm tra OneDrive trước khi thử lại. "+officeError(code,data,e,h));
            state.fileNote="Đã tải lên. Đang cấp quyền đọc…";notify();
            graph("POST","me/drive/items/"+graphPart(data.id)+"/invite",{recipients:job.recipients,requireSignIn:true,sendInvitation:false,roles:["read"]},function(c,d,err,headers){
                if(job!==attachmentJob)return;
                if(c!==200||!d||!d.value||!d.value.length)return attachmentEnd("Tệp còn trên OneDrive. Chưa gửi liên kết. "+officeError(c,d,err,headers));
                if(data.webUrl.length>5800||state.chatId!==job.id||state.sending)return attachmentEnd("Tệp đã chia sẻ trên OneDrive nhưng chưa gửi vào chat.");
                state.fileNote="Đang gửi liên kết…";notify();
                api.sendMessage(job.name.slice(45)+"\n"+data.webUrl,job);
            });
        });
    };
    clearOffice();
    api.state=state;return api;
}

// QtQuick 1 / BB10 QVariant properties can convert plain JS objects to maps,
// losing callable members. Keep the live API in this script engine instead.
var liveController=null;
function controller() { return liveController; }
function initialize(io) {
    var candidate=create(io);
    if(!candidate || typeof candidate.startLogin!=="function")throw new Error("Không tạo được bộ điều khiển JavaScript");
    liveController=candidate;
}
function releaseController() { liveController=null; }

// WHATWG named character references (Python html.entities, semicolon forms).
var HTML_ENTITIES={"Aacute":"\u00c1","aacute":"\u00e1","Abreve":"\u0102","abreve":"\u0103","ac":"\u223e","acd":"\u223f","acE":"\u223e\u0333","Acirc":"\u00c2","acirc":"\u00e2","acute":"\u00b4","Acy":"\u0410","acy":"\u0430","AElig":"\u00c6","aelig":"\u00e6","af":"\u2061","Afr":"\ud835\udd04","afr":"\ud835\udd1e","Agrave":"\u00c0","agrave":"\u00e0","alefsym":"\u2135","aleph":"\u2135","Alpha":"\u0391","alpha":"\u03b1","Amacr":"\u0100","amacr":"\u0101","amalg":"\u2a3f","AMP":"&","amp":"&","And":"\u2a53","and":"\u2227","andand":"\u2a55","andd":"\u2a5c","andslope":"\u2a58","andv":"\u2a5a","ang":"\u2220","ange":"\u29a4","angle":"\u2220","angmsd":"\u2221","angmsdaa":"\u29a8","angmsdab":"\u29a9","angmsdac":"\u29aa","angmsdad":"\u29ab","angmsdae":"\u29ac","angmsdaf":"\u29ad","angmsdag":"\u29ae","angmsdah":"\u29af","angrt":"\u221f","angrtvb":"\u22be","angrtvbd":"\u299d","angsph":"\u2222","angst":"\u00c5","angzarr":"\u237c","Aogon":"\u0104","aogon":"\u0105","Aopf":"\ud835\udd38","aopf":"\ud835\udd52","ap":"\u2248","apacir":"\u2a6f","apE":"\u2a70","ape":"\u224a","apid":"\u224b","apos":"'","ApplyFunction":"\u2061","approx":"\u2248","approxeq":"\u224a","Aring":"\u00c5","aring":"\u00e5","Ascr":"\ud835\udc9c","ascr":"\ud835\udcb6","Assign":"\u2254","ast":"*","asymp":"\u2248","asympeq":"\u224d","Atilde":"\u00c3","atilde":"\u00e3","Auml":"\u00c4","auml":"\u00e4","awconint":"\u2233","awint":"\u2a11","backcong":"\u224c","backepsilon":"\u03f6","backprime":"\u2035","backsim":"\u223d","backsimeq":"\u22cd","Backslash":"\u2216","Barv":"\u2ae7","barvee":"\u22bd","Barwed":"\u2306","barwed":"\u2305","barwedge":"\u2305","bbrk":"\u23b5","bbrktbrk":"\u23b6","bcong":"\u224c","Bcy":"\u0411","bcy":"\u0431","bdquo":"\u201e","becaus":"\u2235","Because":"\u2235","because":"\u2235","bemptyv":"\u29b0","bepsi":"\u03f6","bernou":"\u212c","Bernoullis":"\u212c","Beta":"\u0392","beta":"\u03b2","beth":"\u2136","between":"\u226c","Bfr":"\ud835\udd05","bfr":"\ud835\udd1f","bigcap":"\u22c2","bigcirc":"\u25ef","bigcup":"\u22c3","bigodot":"\u2a00","bigoplus":"\u2a01","bigotimes":"\u2a02","bigsqcup":"\u2a06","bigstar":"\u2605","bigtriangledown":"\u25bd","bigtriangleup":"\u25b3","biguplus":"\u2a04","bigvee":"\u22c1","bigwedge":"\u22c0","bkarow":"\u290d","blacklozenge":"\u29eb","blacksquare":"\u25aa","blacktriangle":"\u25b4","blacktriangledown":"\u25be","blacktriangleleft":"\u25c2","blacktriangleright":"\u25b8","blank":"\u2423","blk12":"\u2592","blk14":"\u2591","blk34":"\u2593","block":"\u2588","bne":"=\u20e5","bnequiv":"\u2261\u20e5","bNot":"\u2aed","bnot":"\u2310","Bopf":"\ud835\udd39","bopf":"\ud835\udd53","bot":"\u22a5","bottom":"\u22a5","bowtie":"\u22c8","boxbox":"\u29c9","boxDL":"\u2557","boxDl":"\u2556","boxdL":"\u2555","boxdl":"\u2510","boxDR":"\u2554","boxDr":"\u2553","boxdR":"\u2552","boxdr":"\u250c","boxH":"\u2550","boxh":"\u2500","boxHD":"\u2566","boxHd":"\u2564","boxhD":"\u2565","boxhd":"\u252c","boxHU":"\u2569","boxHu":"\u2567","boxhU":"\u2568","boxhu":"\u2534","boxminus":"\u229f","boxplus":"\u229e","boxtimes":"\u22a0","boxUL":"\u255d","boxUl":"\u255c","boxuL":"\u255b","boxul":"\u2518","boxUR":"\u255a","boxUr":"\u2559","boxuR":"\u2558","boxur":"\u2514","boxV":"\u2551","boxv":"\u2502","boxVH":"\u256c","boxVh":"\u256b","boxvH":"\u256a","boxvh":"\u253c","boxVL":"\u2563","boxVl":"\u2562","boxvL":"\u2561","boxvl":"\u2524","boxVR":"\u2560","boxVr":"\u255f","boxvR":"\u255e","boxvr":"\u251c","bprime":"\u2035","Breve":"\u02d8","breve":"\u02d8","brvbar":"\u00a6","Bscr":"\u212c","bscr":"\ud835\udcb7","bsemi":"\u204f","bsim":"\u223d","bsime":"\u22cd","bsol":"\\","bsolb":"\u29c5","bsolhsub":"\u27c8","bull":"\u2022","bullet":"\u2022","bump":"\u224e","bumpE":"\u2aae","bumpe":"\u224f","Bumpeq":"\u224e","bumpeq":"\u224f","Cacute":"\u0106","cacute":"\u0107","Cap":"\u22d2","cap":"\u2229","capand":"\u2a44","capbrcup":"\u2a49","capcap":"\u2a4b","capcup":"\u2a47","capdot":"\u2a40","CapitalDifferentialD":"\u2145","caps":"\u2229\ufe00","caret":"\u2041","caron":"\u02c7","Cayleys":"\u212d","ccaps":"\u2a4d","Ccaron":"\u010c","ccaron":"\u010d","Ccedil":"\u00c7","ccedil":"\u00e7","Ccirc":"\u0108","ccirc":"\u0109","Cconint":"\u2230","ccups":"\u2a4c","ccupssm":"\u2a50","Cdot":"\u010a","cdot":"\u010b","cedil":"\u00b8","Cedilla":"\u00b8","cemptyv":"\u29b2","cent":"\u00a2","CenterDot":"\u00b7","centerdot":"\u00b7","Cfr":"\u212d","cfr":"\ud835\udd20","CHcy":"\u0427","chcy":"\u0447","check":"\u2713","checkmark":"\u2713","Chi":"\u03a7","chi":"\u03c7","cir":"\u25cb","circ":"\u02c6","circeq":"\u2257","circlearrowleft":"\u21ba","circlearrowright":"\u21bb","circledast":"\u229b","circledcirc":"\u229a","circleddash":"\u229d","CircleDot":"\u2299","circledR":"\u00ae","circledS":"\u24c8","CircleMinus":"\u2296","CirclePlus":"\u2295","CircleTimes":"\u2297","cirE":"\u29c3","cire":"\u2257","cirfnint":"\u2a10","cirmid":"\u2aef","cirscir":"\u29c2","ClockwiseContourIntegral":"\u2232","CloseCurlyDoubleQuote":"\u201d","CloseCurlyQuote":"\u2019","clubs":"\u2663","clubsuit":"\u2663","Colon":"\u2237","colon":":","Colone":"\u2a74","colone":"\u2254","coloneq":"\u2254","comma":",","commat":"@","comp":"\u2201","compfn":"\u2218","complement":"\u2201","complexes":"\u2102","cong":"\u2245","congdot":"\u2a6d","Congruent":"\u2261","Conint":"\u222f","conint":"\u222e","ContourIntegral":"\u222e","Copf":"\u2102","copf":"\ud835\udd54","coprod":"\u2210","Coproduct":"\u2210","COPY":"\u00a9","copy":"\u00a9","copysr":"\u2117","CounterClockwiseContourIntegral":"\u2233","crarr":"\u21b5","Cross":"\u2a2f","cross":"\u2717","Cscr":"\ud835\udc9e","cscr":"\ud835\udcb8","csub":"\u2acf","csube":"\u2ad1","csup":"\u2ad0","csupe":"\u2ad2","ctdot":"\u22ef","cudarrl":"\u2938","cudarrr":"\u2935","cuepr":"\u22de","cuesc":"\u22df","cularr":"\u21b6","cularrp":"\u293d","Cup":"\u22d3","cup":"\u222a","cupbrcap":"\u2a48","CupCap":"\u224d","cupcap":"\u2a46","cupcup":"\u2a4a","cupdot":"\u228d","cupor":"\u2a45","cups":"\u222a\ufe00","curarr":"\u21b7","curarrm":"\u293c","curlyeqprec":"\u22de","curlyeqsucc":"\u22df","curlyvee":"\u22ce","curlywedge":"\u22cf","curren":"\u00a4","curvearrowleft":"\u21b6","curvearrowright":"\u21b7","cuvee":"\u22ce","cuwed":"\u22cf","cwconint":"\u2232","cwint":"\u2231","cylcty":"\u232d","Dagger":"\u2021","dagger":"\u2020","daleth":"\u2138","Darr":"\u21a1","dArr":"\u21d3","darr":"\u2193","dash":"\u2010","Dashv":"\u2ae4","dashv":"\u22a3","dbkarow":"\u290f","dblac":"\u02dd","Dcaron":"\u010e","dcaron":"\u010f","Dcy":"\u0414","dcy":"\u0434","DD":"\u2145","dd":"\u2146","ddagger":"\u2021","ddarr":"\u21ca","DDotrahd":"\u2911","ddotseq":"\u2a77","deg":"\u00b0","Del":"\u2207","Delta":"\u0394","delta":"\u03b4","demptyv":"\u29b1","dfisht":"\u297f","Dfr":"\ud835\udd07","dfr":"\ud835\udd21","dHar":"\u2965","dharl":"\u21c3","dharr":"\u21c2","DiacriticalAcute":"\u00b4","DiacriticalDot":"\u02d9","DiacriticalDoubleAcute":"\u02dd","DiacriticalGrave":"`","DiacriticalTilde":"\u02dc","diam":"\u22c4","Diamond":"\u22c4","diamond":"\u22c4","diamondsuit":"\u2666","diams":"\u2666","die":"\u00a8","DifferentialD":"\u2146","digamma":"\u03dd","disin":"\u22f2","div":"\u00f7","divide":"\u00f7","divideontimes":"\u22c7","divonx":"\u22c7","DJcy":"\u0402","djcy":"\u0452","dlcorn":"\u231e","dlcrop":"\u230d","dollar":"$","Dopf":"\ud835\udd3b","dopf":"\ud835\udd55","Dot":"\u00a8","dot":"\u02d9","DotDot":"\u20dc","doteq":"\u2250","doteqdot":"\u2251","DotEqual":"\u2250","dotminus":"\u2238","dotplus":"\u2214","dotsquare":"\u22a1","doublebarwedge":"\u2306","DoubleContourIntegral":"\u222f","DoubleDot":"\u00a8","DoubleDownArrow":"\u21d3","DoubleLeftArrow":"\u21d0","DoubleLeftRightArrow":"\u21d4","DoubleLeftTee":"\u2ae4","DoubleLongLeftArrow":"\u27f8","DoubleLongLeftRightArrow":"\u27fa","DoubleLongRightArrow":"\u27f9","DoubleRightArrow":"\u21d2","DoubleRightTee":"\u22a8","DoubleUpArrow":"\u21d1","DoubleUpDownArrow":"\u21d5","DoubleVerticalBar":"\u2225","DownArrow":"\u2193","Downarrow":"\u21d3","downarrow":"\u2193","DownArrowBar":"\u2913","DownArrowUpArrow":"\u21f5","DownBreve":"\u0311","downdownarrows":"\u21ca","downharpoonleft":"\u21c3","downharpoonright":"\u21c2","DownLeftRightVector":"\u2950","DownLeftTeeVector":"\u295e","DownLeftVector":"\u21bd","DownLeftVectorBar":"\u2956","DownRightTeeVector":"\u295f","DownRightVector":"\u21c1","DownRightVectorBar":"\u2957","DownTee":"\u22a4","DownTeeArrow":"\u21a7","drbkarow":"\u2910","drcorn":"\u231f","drcrop":"\u230c","Dscr":"\ud835\udc9f","dscr":"\ud835\udcb9","DScy":"\u0405","dscy":"\u0455","dsol":"\u29f6","Dstrok":"\u0110","dstrok":"\u0111","dtdot":"\u22f1","dtri":"\u25bf","dtrif":"\u25be","duarr":"\u21f5","duhar":"\u296f","dwangle":"\u29a6","DZcy":"\u040f","dzcy":"\u045f","dzigrarr":"\u27ff","Eacute":"\u00c9","eacute":"\u00e9","easter":"\u2a6e","Ecaron":"\u011a","ecaron":"\u011b","ecir":"\u2256","Ecirc":"\u00ca","ecirc":"\u00ea","ecolon":"\u2255","Ecy":"\u042d","ecy":"\u044d","eDDot":"\u2a77","Edot":"\u0116","eDot":"\u2251","edot":"\u0117","ee":"\u2147","efDot":"\u2252","Efr":"\ud835\udd08","efr":"\ud835\udd22","eg":"\u2a9a","Egrave":"\u00c8","egrave":"\u00e8","egs":"\u2a96","egsdot":"\u2a98","el":"\u2a99","Element":"\u2208","elinters":"\u23e7","ell":"\u2113","els":"\u2a95","elsdot":"\u2a97","Emacr":"\u0112","emacr":"\u0113","empty":"\u2205","emptyset":"\u2205","EmptySmallSquare":"\u25fb","emptyv":"\u2205","EmptyVerySmallSquare":"\u25ab","emsp13":"\u2004","emsp14":"\u2005","emsp":"\u2003","ENG":"\u014a","eng":"\u014b","ensp":"\u2002","Eogon":"\u0118","eogon":"\u0119","Eopf":"\ud835\udd3c","eopf":"\ud835\udd56","epar":"\u22d5","eparsl":"\u29e3","eplus":"\u2a71","epsi":"\u03b5","Epsilon":"\u0395","epsilon":"\u03b5","epsiv":"\u03f5","eqcirc":"\u2256","eqcolon":"\u2255","eqsim":"\u2242","eqslantgtr":"\u2a96","eqslantless":"\u2a95","Equal":"\u2a75","equals":"=","EqualTilde":"\u2242","equest":"\u225f","Equilibrium":"\u21cc","equiv":"\u2261","equivDD":"\u2a78","eqvparsl":"\u29e5","erarr":"\u2971","erDot":"\u2253","Escr":"\u2130","escr":"\u212f","esdot":"\u2250","Esim":"\u2a73","esim":"\u2242","Eta":"\u0397","eta":"\u03b7","ETH":"\u00d0","eth":"\u00f0","Euml":"\u00cb","euml":"\u00eb","euro":"\u20ac","excl":"!","exist":"\u2203","Exists":"\u2203","expectation":"\u2130","ExponentialE":"\u2147","exponentiale":"\u2147","fallingdotseq":"\u2252","Fcy":"\u0424","fcy":"\u0444","female":"\u2640","ffilig":"\ufb03","fflig":"\ufb00","ffllig":"\ufb04","Ffr":"\ud835\udd09","ffr":"\ud835\udd23","filig":"\ufb01","FilledSmallSquare":"\u25fc","FilledVerySmallSquare":"\u25aa","fjlig":"fj","flat":"\u266d","fllig":"\ufb02","fltns":"\u25b1","fnof":"\u0192","Fopf":"\ud835\udd3d","fopf":"\ud835\udd57","ForAll":"\u2200","forall":"\u2200","fork":"\u22d4","forkv":"\u2ad9","Fouriertrf":"\u2131","fpartint":"\u2a0d","frac12":"\u00bd","frac13":"\u2153","frac14":"\u00bc","frac15":"\u2155","frac16":"\u2159","frac18":"\u215b","frac23":"\u2154","frac25":"\u2156","frac34":"\u00be","frac35":"\u2157","frac38":"\u215c","frac45":"\u2158","frac56":"\u215a","frac58":"\u215d","frac78":"\u215e","frasl":"\u2044","frown":"\u2322","Fscr":"\u2131","fscr":"\ud835\udcbb","gacute":"\u01f5","Gamma":"\u0393","gamma":"\u03b3","Gammad":"\u03dc","gammad":"\u03dd","gap":"\u2a86","Gbreve":"\u011e","gbreve":"\u011f","Gcedil":"\u0122","Gcirc":"\u011c","gcirc":"\u011d","Gcy":"\u0413","gcy":"\u0433","Gdot":"\u0120","gdot":"\u0121","gE":"\u2267","ge":"\u2265","gEl":"\u2a8c","gel":"\u22db","geq":"\u2265","geqq":"\u2267","geqslant":"\u2a7e","ges":"\u2a7e","gescc":"\u2aa9","gesdot":"\u2a80","gesdoto":"\u2a82","gesdotol":"\u2a84","gesl":"\u22db\ufe00","gesles":"\u2a94","Gfr":"\ud835\udd0a","gfr":"\ud835\udd24","Gg":"\u22d9","gg":"\u226b","ggg":"\u22d9","gimel":"\u2137","GJcy":"\u0403","gjcy":"\u0453","gl":"\u2277","gla":"\u2aa5","glE":"\u2a92","glj":"\u2aa4","gnap":"\u2a8a","gnapprox":"\u2a8a","gnE":"\u2269","gne":"\u2a88","gneq":"\u2a88","gneqq":"\u2269","gnsim":"\u22e7","Gopf":"\ud835\udd3e","gopf":"\ud835\udd58","grave":"`","GreaterEqual":"\u2265","GreaterEqualLess":"\u22db","GreaterFullEqual":"\u2267","GreaterGreater":"\u2aa2","GreaterLess":"\u2277","GreaterSlantEqual":"\u2a7e","GreaterTilde":"\u2273","Gscr":"\ud835\udca2","gscr":"\u210a","gsim":"\u2273","gsime":"\u2a8e","gsiml":"\u2a90","GT":">","Gt":"\u226b","gt":">","gtcc":"\u2aa7","gtcir":"\u2a7a","gtdot":"\u22d7","gtlPar":"\u2995","gtquest":"\u2a7c","gtrapprox":"\u2a86","gtrarr":"\u2978","gtrdot":"\u22d7","gtreqless":"\u22db","gtreqqless":"\u2a8c","gtrless":"\u2277","gtrsim":"\u2273","gvertneqq":"\u2269\ufe00","gvnE":"\u2269\ufe00","Hacek":"\u02c7","hairsp":"\u200a","half":"\u00bd","hamilt":"\u210b","HARDcy":"\u042a","hardcy":"\u044a","hArr":"\u21d4","harr":"\u2194","harrcir":"\u2948","harrw":"\u21ad","Hat":"^","hbar":"\u210f","Hcirc":"\u0124","hcirc":"\u0125","hearts":"\u2665","heartsuit":"\u2665","hellip":"\u2026","hercon":"\u22b9","Hfr":"\u210c","hfr":"\ud835\udd25","HilbertSpace":"\u210b","hksearow":"\u2925","hkswarow":"\u2926","hoarr":"\u21ff","homtht":"\u223b","hookleftarrow":"\u21a9","hookrightarrow":"\u21aa","Hopf":"\u210d","hopf":"\ud835\udd59","horbar":"\u2015","HorizontalLine":"\u2500","Hscr":"\u210b","hscr":"\ud835\udcbd","hslash":"\u210f","Hstrok":"\u0126","hstrok":"\u0127","HumpDownHump":"\u224e","HumpEqual":"\u224f","hybull":"\u2043","hyphen":"\u2010","Iacute":"\u00cd","iacute":"\u00ed","ic":"\u2063","Icirc":"\u00ce","icirc":"\u00ee","Icy":"\u0418","icy":"\u0438","Idot":"\u0130","IEcy":"\u0415","iecy":"\u0435","iexcl":"\u00a1","iff":"\u21d4","Ifr":"\u2111","ifr":"\ud835\udd26","Igrave":"\u00cc","igrave":"\u00ec","ii":"\u2148","iiiint":"\u2a0c","iiint":"\u222d","iinfin":"\u29dc","iiota":"\u2129","IJlig":"\u0132","ijlig":"\u0133","Im":"\u2111","Imacr":"\u012a","imacr":"\u012b","image":"\u2111","ImaginaryI":"\u2148","imagline":"\u2110","imagpart":"\u2111","imath":"\u0131","imof":"\u22b7","imped":"\u01b5","Implies":"\u21d2","in":"\u2208","incare":"\u2105","infin":"\u221e","infintie":"\u29dd","inodot":"\u0131","Int":"\u222c","int":"\u222b","intcal":"\u22ba","integers":"\u2124","Integral":"\u222b","intercal":"\u22ba","Intersection":"\u22c2","intlarhk":"\u2a17","intprod":"\u2a3c","InvisibleComma":"\u2063","InvisibleTimes":"\u2062","IOcy":"\u0401","iocy":"\u0451","Iogon":"\u012e","iogon":"\u012f","Iopf":"\ud835\udd40","iopf":"\ud835\udd5a","Iota":"\u0399","iota":"\u03b9","iprod":"\u2a3c","iquest":"\u00bf","Iscr":"\u2110","iscr":"\ud835\udcbe","isin":"\u2208","isindot":"\u22f5","isinE":"\u22f9","isins":"\u22f4","isinsv":"\u22f3","isinv":"\u2208","it":"\u2062","Itilde":"\u0128","itilde":"\u0129","Iukcy":"\u0406","iukcy":"\u0456","Iuml":"\u00cf","iuml":"\u00ef","Jcirc":"\u0134","jcirc":"\u0135","Jcy":"\u0419","jcy":"\u0439","Jfr":"\ud835\udd0d","jfr":"\ud835\udd27","jmath":"\u0237","Jopf":"\ud835\udd41","jopf":"\ud835\udd5b","Jscr":"\ud835\udca5","jscr":"\ud835\udcbf","Jsercy":"\u0408","jsercy":"\u0458","Jukcy":"\u0404","jukcy":"\u0454","Kappa":"\u039a","kappa":"\u03ba","kappav":"\u03f0","Kcedil":"\u0136","kcedil":"\u0137","Kcy":"\u041a","kcy":"\u043a","Kfr":"\ud835\udd0e","kfr":"\ud835\udd28","kgreen":"\u0138","KHcy":"\u0425","khcy":"\u0445","KJcy":"\u040c","kjcy":"\u045c","Kopf":"\ud835\udd42","kopf":"\ud835\udd5c","Kscr":"\ud835\udca6","kscr":"\ud835\udcc0","lAarr":"\u21da","Lacute":"\u0139","lacute":"\u013a","laemptyv":"\u29b4","lagran":"\u2112","Lambda":"\u039b","lambda":"\u03bb","Lang":"\u27ea","lang":"\u27e8","langd":"\u2991","langle":"\u27e8","lap":"\u2a85","Laplacetrf":"\u2112","laquo":"\u00ab","Larr":"\u219e","lArr":"\u21d0","larr":"\u2190","larrb":"\u21e4","larrbfs":"\u291f","larrfs":"\u291d","larrhk":"\u21a9","larrlp":"\u21ab","larrpl":"\u2939","larrsim":"\u2973","larrtl":"\u21a2","lat":"\u2aab","lAtail":"\u291b","latail":"\u2919","late":"\u2aad","lates":"\u2aad\ufe00","lBarr":"\u290e","lbarr":"\u290c","lbbrk":"\u2772","lbrace":"{","lbrack":"[","lbrke":"\u298b","lbrksld":"\u298f","lbrkslu":"\u298d","Lcaron":"\u013d","lcaron":"\u013e","Lcedil":"\u013b","lcedil":"\u013c","lceil":"\u2308","lcub":"{","Lcy":"\u041b","lcy":"\u043b","ldca":"\u2936","ldquo":"\u201c","ldquor":"\u201e","ldrdhar":"\u2967","ldrushar":"\u294b","ldsh":"\u21b2","lE":"\u2266","le":"\u2264","LeftAngleBracket":"\u27e8","LeftArrow":"\u2190","Leftarrow":"\u21d0","leftarrow":"\u2190","LeftArrowBar":"\u21e4","LeftArrowRightArrow":"\u21c6","leftarrowtail":"\u21a2","LeftCeiling":"\u2308","LeftDoubleBracket":"\u27e6","LeftDownTeeVector":"\u2961","LeftDownVector":"\u21c3","LeftDownVectorBar":"\u2959","LeftFloor":"\u230a","leftharpoondown":"\u21bd","leftharpoonup":"\u21bc","leftleftarrows":"\u21c7","LeftRightArrow":"\u2194","Leftrightarrow":"\u21d4","leftrightarrow":"\u2194","leftrightarrows":"\u21c6","leftrightharpoons":"\u21cb","leftrightsquigarrow":"\u21ad","LeftRightVector":"\u294e","LeftTee":"\u22a3","LeftTeeArrow":"\u21a4","LeftTeeVector":"\u295a","leftthreetimes":"\u22cb","LeftTriangle":"\u22b2","LeftTriangleBar":"\u29cf","LeftTriangleEqual":"\u22b4","LeftUpDownVector":"\u2951","LeftUpTeeVector":"\u2960","LeftUpVector":"\u21bf","LeftUpVectorBar":"\u2958","LeftVector":"\u21bc","LeftVectorBar":"\u2952","lEg":"\u2a8b","leg":"\u22da","leq":"\u2264","leqq":"\u2266","leqslant":"\u2a7d","les":"\u2a7d","lescc":"\u2aa8","lesdot":"\u2a7f","lesdoto":"\u2a81","lesdotor":"\u2a83","lesg":"\u22da\ufe00","lesges":"\u2a93","lessapprox":"\u2a85","lessdot":"\u22d6","lesseqgtr":"\u22da","lesseqqgtr":"\u2a8b","LessEqualGreater":"\u22da","LessFullEqual":"\u2266","LessGreater":"\u2276","lessgtr":"\u2276","LessLess":"\u2aa1","lesssim":"\u2272","LessSlantEqual":"\u2a7d","LessTilde":"\u2272","lfisht":"\u297c","lfloor":"\u230a","Lfr":"\ud835\udd0f","lfr":"\ud835\udd29","lg":"\u2276","lgE":"\u2a91","lHar":"\u2962","lhard":"\u21bd","lharu":"\u21bc","lharul":"\u296a","lhblk":"\u2584","LJcy":"\u0409","ljcy":"\u0459","Ll":"\u22d8","ll":"\u226a","llarr":"\u21c7","llcorner":"\u231e","Lleftarrow":"\u21da","llhard":"\u296b","lltri":"\u25fa","Lmidot":"\u013f","lmidot":"\u0140","lmoust":"\u23b0","lmoustache":"\u23b0","lnap":"\u2a89","lnapprox":"\u2a89","lnE":"\u2268","lne":"\u2a87","lneq":"\u2a87","lneqq":"\u2268","lnsim":"\u22e6","loang":"\u27ec","loarr":"\u21fd","lobrk":"\u27e6","LongLeftArrow":"\u27f5","Longleftarrow":"\u27f8","longleftarrow":"\u27f5","LongLeftRightArrow":"\u27f7","Longleftrightarrow":"\u27fa","longleftrightarrow":"\u27f7","longmapsto":"\u27fc","LongRightArrow":"\u27f6","Longrightarrow":"\u27f9","longrightarrow":"\u27f6","looparrowleft":"\u21ab","looparrowright":"\u21ac","lopar":"\u2985","Lopf":"\ud835\udd43","lopf":"\ud835\udd5d","loplus":"\u2a2d","lotimes":"\u2a34","lowast":"\u2217","lowbar":"_","LowerLeftArrow":"\u2199","LowerRightArrow":"\u2198","loz":"\u25ca","lozenge":"\u25ca","lozf":"\u29eb","lpar":"(","lparlt":"\u2993","lrarr":"\u21c6","lrcorner":"\u231f","lrhar":"\u21cb","lrhard":"\u296d","lrm":"\u200e","lrtri":"\u22bf","lsaquo":"\u2039","Lscr":"\u2112","lscr":"\ud835\udcc1","Lsh":"\u21b0","lsh":"\u21b0","lsim":"\u2272","lsime":"\u2a8d","lsimg":"\u2a8f","lsqb":"[","lsquo":"\u2018","lsquor":"\u201a","Lstrok":"\u0141","lstrok":"\u0142","LT":"<","Lt":"\u226a","lt":"<","ltcc":"\u2aa6","ltcir":"\u2a79","ltdot":"\u22d6","lthree":"\u22cb","ltimes":"\u22c9","ltlarr":"\u2976","ltquest":"\u2a7b","ltri":"\u25c3","ltrie":"\u22b4","ltrif":"\u25c2","ltrPar":"\u2996","lurdshar":"\u294a","luruhar":"\u2966","lvertneqq":"\u2268\ufe00","lvnE":"\u2268\ufe00","macr":"\u00af","male":"\u2642","malt":"\u2720","maltese":"\u2720","Map":"\u2905","map":"\u21a6","mapsto":"\u21a6","mapstodown":"\u21a7","mapstoleft":"\u21a4","mapstoup":"\u21a5","marker":"\u25ae","mcomma":"\u2a29","Mcy":"\u041c","mcy":"\u043c","mdash":"\u2014","mDDot":"\u223a","measuredangle":"\u2221","MediumSpace":"\u205f","Mellintrf":"\u2133","Mfr":"\ud835\udd10","mfr":"\ud835\udd2a","mho":"\u2127","micro":"\u00b5","mid":"\u2223","midast":"*","midcir":"\u2af0","middot":"\u00b7","minus":"\u2212","minusb":"\u229f","minusd":"\u2238","minusdu":"\u2a2a","MinusPlus":"\u2213","mlcp":"\u2adb","mldr":"\u2026","mnplus":"\u2213","models":"\u22a7","Mopf":"\ud835\udd44","mopf":"\ud835\udd5e","mp":"\u2213","Mscr":"\u2133","mscr":"\ud835\udcc2","mstpos":"\u223e","Mu":"\u039c","mu":"\u03bc","multimap":"\u22b8","mumap":"\u22b8","nabla":"\u2207","Nacute":"\u0143","nacute":"\u0144","nang":"\u2220\u20d2","nap":"\u2249","napE":"\u2a70\u0338","napid":"\u224b\u0338","napos":"\u0149","napprox":"\u2249","natur":"\u266e","natural":"\u266e","naturals":"\u2115","nbsp":"\u00a0","nbump":"\u224e\u0338","nbumpe":"\u224f\u0338","ncap":"\u2a43","Ncaron":"\u0147","ncaron":"\u0148","Ncedil":"\u0145","ncedil":"\u0146","ncong":"\u2247","ncongdot":"\u2a6d\u0338","ncup":"\u2a42","Ncy":"\u041d","ncy":"\u043d","ndash":"\u2013","ne":"\u2260","nearhk":"\u2924","neArr":"\u21d7","nearr":"\u2197","nearrow":"\u2197","nedot":"\u2250\u0338","NegativeMediumSpace":"\u200b","NegativeThickSpace":"\u200b","NegativeThinSpace":"\u200b","NegativeVeryThinSpace":"\u200b","nequiv":"\u2262","nesear":"\u2928","nesim":"\u2242\u0338","NestedGreaterGreater":"\u226b","NestedLessLess":"\u226a","NewLine":"\n","nexist":"\u2204","nexists":"\u2204","Nfr":"\ud835\udd11","nfr":"\ud835\udd2b","ngE":"\u2267\u0338","nge":"\u2271","ngeq":"\u2271","ngeqq":"\u2267\u0338","ngeqslant":"\u2a7e\u0338","nges":"\u2a7e\u0338","nGg":"\u22d9\u0338","ngsim":"\u2275","nGt":"\u226b\u20d2","ngt":"\u226f","ngtr":"\u226f","nGtv":"\u226b\u0338","nhArr":"\u21ce","nharr":"\u21ae","nhpar":"\u2af2","ni":"\u220b","nis":"\u22fc","nisd":"\u22fa","niv":"\u220b","NJcy":"\u040a","njcy":"\u045a","nlArr":"\u21cd","nlarr":"\u219a","nldr":"\u2025","nlE":"\u2266\u0338","nle":"\u2270","nLeftarrow":"\u21cd","nleftarrow":"\u219a","nLeftrightarrow":"\u21ce","nleftrightarrow":"\u21ae","nleq":"\u2270","nleqq":"\u2266\u0338","nleqslant":"\u2a7d\u0338","nles":"\u2a7d\u0338","nless":"\u226e","nLl":"\u22d8\u0338","nlsim":"\u2274","nLt":"\u226a\u20d2","nlt":"\u226e","nltri":"\u22ea","nltrie":"\u22ec","nLtv":"\u226a\u0338","nmid":"\u2224","NoBreak":"\u2060","NonBreakingSpace":"\u00a0","Nopf":"\u2115","nopf":"\ud835\udd5f","Not":"\u2aec","not":"\u00ac","NotCongruent":"\u2262","NotCupCap":"\u226d","NotDoubleVerticalBar":"\u2226","NotElement":"\u2209","NotEqual":"\u2260","NotEqualTilde":"\u2242\u0338","NotExists":"\u2204","NotGreater":"\u226f","NotGreaterEqual":"\u2271","NotGreaterFullEqual":"\u2267\u0338","NotGreaterGreater":"\u226b\u0338","NotGreaterLess":"\u2279","NotGreaterSlantEqual":"\u2a7e\u0338","NotGreaterTilde":"\u2275","NotHumpDownHump":"\u224e\u0338","NotHumpEqual":"\u224f\u0338","notin":"\u2209","notindot":"\u22f5\u0338","notinE":"\u22f9\u0338","notinva":"\u2209","notinvb":"\u22f7","notinvc":"\u22f6","NotLeftTriangle":"\u22ea","NotLeftTriangleBar":"\u29cf\u0338","NotLeftTriangleEqual":"\u22ec","NotLess":"\u226e","NotLessEqual":"\u2270","NotLessGreater":"\u2278","NotLessLess":"\u226a\u0338","NotLessSlantEqual":"\u2a7d\u0338","NotLessTilde":"\u2274","NotNestedGreaterGreater":"\u2aa2\u0338","NotNestedLessLess":"\u2aa1\u0338","notni":"\u220c","notniva":"\u220c","notnivb":"\u22fe","notnivc":"\u22fd","NotPrecedes":"\u2280","NotPrecedesEqual":"\u2aaf\u0338","NotPrecedesSlantEqual":"\u22e0","NotReverseElement":"\u220c","NotRightTriangle":"\u22eb","NotRightTriangleBar":"\u29d0\u0338","NotRightTriangleEqual":"\u22ed","NotSquareSubset":"\u228f\u0338","NotSquareSubsetEqual":"\u22e2","NotSquareSuperset":"\u2290\u0338","NotSquareSupersetEqual":"\u22e3","NotSubset":"\u2282\u20d2","NotSubsetEqual":"\u2288","NotSucceeds":"\u2281","NotSucceedsEqual":"\u2ab0\u0338","NotSucceedsSlantEqual":"\u22e1","NotSucceedsTilde":"\u227f\u0338","NotSuperset":"\u2283\u20d2","NotSupersetEqual":"\u2289","NotTilde":"\u2241","NotTildeEqual":"\u2244","NotTildeFullEqual":"\u2247","NotTildeTilde":"\u2249","NotVerticalBar":"\u2224","npar":"\u2226","nparallel":"\u2226","nparsl":"\u2afd\u20e5","npart":"\u2202\u0338","npolint":"\u2a14","npr":"\u2280","nprcue":"\u22e0","npre":"\u2aaf\u0338","nprec":"\u2280","npreceq":"\u2aaf\u0338","nrArr":"\u21cf","nrarr":"\u219b","nrarrc":"\u2933\u0338","nrarrw":"\u219d\u0338","nRightarrow":"\u21cf","nrightarrow":"\u219b","nrtri":"\u22eb","nrtrie":"\u22ed","nsc":"\u2281","nsccue":"\u22e1","nsce":"\u2ab0\u0338","Nscr":"\ud835\udca9","nscr":"\ud835\udcc3","nshortmid":"\u2224","nshortparallel":"\u2226","nsim":"\u2241","nsime":"\u2244","nsimeq":"\u2244","nsmid":"\u2224","nspar":"\u2226","nsqsube":"\u22e2","nsqsupe":"\u22e3","nsub":"\u2284","nsubE":"\u2ac5\u0338","nsube":"\u2288","nsubset":"\u2282\u20d2","nsubseteq":"\u2288","nsubseteqq":"\u2ac5\u0338","nsucc":"\u2281","nsucceq":"\u2ab0\u0338","nsup":"\u2285","nsupE":"\u2ac6\u0338","nsupe":"\u2289","nsupset":"\u2283\u20d2","nsupseteq":"\u2289","nsupseteqq":"\u2ac6\u0338","ntgl":"\u2279","Ntilde":"\u00d1","ntilde":"\u00f1","ntlg":"\u2278","ntriangleleft":"\u22ea","ntrianglelefteq":"\u22ec","ntriangleright":"\u22eb","ntrianglerighteq":"\u22ed","Nu":"\u039d","nu":"\u03bd","num":"#","numero":"\u2116","numsp":"\u2007","nvap":"\u224d\u20d2","nVDash":"\u22af","nVdash":"\u22ae","nvDash":"\u22ad","nvdash":"\u22ac","nvge":"\u2265\u20d2","nvgt":">\u20d2","nvHarr":"\u2904","nvinfin":"\u29de","nvlArr":"\u2902","nvle":"\u2264\u20d2","nvlt":"<\u20d2","nvltrie":"\u22b4\u20d2","nvrArr":"\u2903","nvrtrie":"\u22b5\u20d2","nvsim":"\u223c\u20d2","nwarhk":"\u2923","nwArr":"\u21d6","nwarr":"\u2196","nwarrow":"\u2196","nwnear":"\u2927","Oacute":"\u00d3","oacute":"\u00f3","oast":"\u229b","ocir":"\u229a","Ocirc":"\u00d4","ocirc":"\u00f4","Ocy":"\u041e","ocy":"\u043e","odash":"\u229d","Odblac":"\u0150","odblac":"\u0151","odiv":"\u2a38","odot":"\u2299","odsold":"\u29bc","OElig":"\u0152","oelig":"\u0153","ofcir":"\u29bf","Ofr":"\ud835\udd12","ofr":"\ud835\udd2c","ogon":"\u02db","Ograve":"\u00d2","ograve":"\u00f2","ogt":"\u29c1","ohbar":"\u29b5","ohm":"\u03a9","oint":"\u222e","olarr":"\u21ba","olcir":"\u29be","olcross":"\u29bb","oline":"\u203e","olt":"\u29c0","Omacr":"\u014c","omacr":"\u014d","Omega":"\u03a9","omega":"\u03c9","Omicron":"\u039f","omicron":"\u03bf","omid":"\u29b6","ominus":"\u2296","Oopf":"\ud835\udd46","oopf":"\ud835\udd60","opar":"\u29b7","OpenCurlyDoubleQuote":"\u201c","OpenCurlyQuote":"\u2018","operp":"\u29b9","oplus":"\u2295","Or":"\u2a54","or":"\u2228","orarr":"\u21bb","ord":"\u2a5d","order":"\u2134","orderof":"\u2134","ordf":"\u00aa","ordm":"\u00ba","origof":"\u22b6","oror":"\u2a56","orslope":"\u2a57","orv":"\u2a5b","oS":"\u24c8","Oscr":"\ud835\udcaa","oscr":"\u2134","Oslash":"\u00d8","oslash":"\u00f8","osol":"\u2298","Otilde":"\u00d5","otilde":"\u00f5","Otimes":"\u2a37","otimes":"\u2297","otimesas":"\u2a36","Ouml":"\u00d6","ouml":"\u00f6","ovbar":"\u233d","OverBar":"\u203e","OverBrace":"\u23de","OverBracket":"\u23b4","OverParenthesis":"\u23dc","par":"\u2225","para":"\u00b6","parallel":"\u2225","parsim":"\u2af3","parsl":"\u2afd","part":"\u2202","PartialD":"\u2202","Pcy":"\u041f","pcy":"\u043f","percnt":"%","period":".","permil":"\u2030","perp":"\u22a5","pertenk":"\u2031","Pfr":"\ud835\udd13","pfr":"\ud835\udd2d","Phi":"\u03a6","phi":"\u03c6","phiv":"\u03d5","phmmat":"\u2133","phone":"\u260e","Pi":"\u03a0","pi":"\u03c0","pitchfork":"\u22d4","piv":"\u03d6","planck":"\u210f","planckh":"\u210e","plankv":"\u210f","plus":"+","plusacir":"\u2a23","plusb":"\u229e","pluscir":"\u2a22","plusdo":"\u2214","plusdu":"\u2a25","pluse":"\u2a72","PlusMinus":"\u00b1","plusmn":"\u00b1","plussim":"\u2a26","plustwo":"\u2a27","pm":"\u00b1","Poincareplane":"\u210c","pointint":"\u2a15","Popf":"\u2119","popf":"\ud835\udd61","pound":"\u00a3","Pr":"\u2abb","pr":"\u227a","prap":"\u2ab7","prcue":"\u227c","prE":"\u2ab3","pre":"\u2aaf","prec":"\u227a","precapprox":"\u2ab7","preccurlyeq":"\u227c","Precedes":"\u227a","PrecedesEqual":"\u2aaf","PrecedesSlantEqual":"\u227c","PrecedesTilde":"\u227e","preceq":"\u2aaf","precnapprox":"\u2ab9","precneqq":"\u2ab5","precnsim":"\u22e8","precsim":"\u227e","Prime":"\u2033","prime":"\u2032","primes":"\u2119","prnap":"\u2ab9","prnE":"\u2ab5","prnsim":"\u22e8","prod":"\u220f","Product":"\u220f","profalar":"\u232e","profline":"\u2312","profsurf":"\u2313","prop":"\u221d","Proportion":"\u2237","Proportional":"\u221d","propto":"\u221d","prsim":"\u227e","prurel":"\u22b0","Pscr":"\ud835\udcab","pscr":"\ud835\udcc5","Psi":"\u03a8","psi":"\u03c8","puncsp":"\u2008","Qfr":"\ud835\udd14","qfr":"\ud835\udd2e","qint":"\u2a0c","Qopf":"\u211a","qopf":"\ud835\udd62","qprime":"\u2057","Qscr":"\ud835\udcac","qscr":"\ud835\udcc6","quaternions":"\u210d","quatint":"\u2a16","quest":"?","questeq":"\u225f","QUOT":"\"","quot":"\"","rAarr":"\u21db","race":"\u223d\u0331","Racute":"\u0154","racute":"\u0155","radic":"\u221a","raemptyv":"\u29b3","Rang":"\u27eb","rang":"\u27e9","rangd":"\u2992","range":"\u29a5","rangle":"\u27e9","raquo":"\u00bb","Rarr":"\u21a0","rArr":"\u21d2","rarr":"\u2192","rarrap":"\u2975","rarrb":"\u21e5","rarrbfs":"\u2920","rarrc":"\u2933","rarrfs":"\u291e","rarrhk":"\u21aa","rarrlp":"\u21ac","rarrpl":"\u2945","rarrsim":"\u2974","Rarrtl":"\u2916","rarrtl":"\u21a3","rarrw":"\u219d","rAtail":"\u291c","ratail":"\u291a","ratio":"\u2236","rationals":"\u211a","RBarr":"\u2910","rBarr":"\u290f","rbarr":"\u290d","rbbrk":"\u2773","rbrace":"}","rbrack":"]","rbrke":"\u298c","rbrksld":"\u298e","rbrkslu":"\u2990","Rcaron":"\u0158","rcaron":"\u0159","Rcedil":"\u0156","rcedil":"\u0157","rceil":"\u2309","rcub":"}","Rcy":"\u0420","rcy":"\u0440","rdca":"\u2937","rdldhar":"\u2969","rdquo":"\u201d","rdquor":"\u201d","rdsh":"\u21b3","Re":"\u211c","real":"\u211c","realine":"\u211b","realpart":"\u211c","reals":"\u211d","rect":"\u25ad","REG":"\u00ae","reg":"\u00ae","ReverseElement":"\u220b","ReverseEquilibrium":"\u21cb","ReverseUpEquilibrium":"\u296f","rfisht":"\u297d","rfloor":"\u230b","Rfr":"\u211c","rfr":"\ud835\udd2f","rHar":"\u2964","rhard":"\u21c1","rharu":"\u21c0","rharul":"\u296c","Rho":"\u03a1","rho":"\u03c1","rhov":"\u03f1","RightAngleBracket":"\u27e9","RightArrow":"\u2192","Rightarrow":"\u21d2","rightarrow":"\u2192","RightArrowBar":"\u21e5","RightArrowLeftArrow":"\u21c4","rightarrowtail":"\u21a3","RightCeiling":"\u2309","RightDoubleBracket":"\u27e7","RightDownTeeVector":"\u295d","RightDownVector":"\u21c2","RightDownVectorBar":"\u2955","RightFloor":"\u230b","rightharpoondown":"\u21c1","rightharpoonup":"\u21c0","rightleftarrows":"\u21c4","rightleftharpoons":"\u21cc","rightrightarrows":"\u21c9","rightsquigarrow":"\u219d","RightTee":"\u22a2","RightTeeArrow":"\u21a6","RightTeeVector":"\u295b","rightthreetimes":"\u22cc","RightTriangle":"\u22b3","RightTriangleBar":"\u29d0","RightTriangleEqual":"\u22b5","RightUpDownVector":"\u294f","RightUpTeeVector":"\u295c","RightUpVector":"\u21be","RightUpVectorBar":"\u2954","RightVector":"\u21c0","RightVectorBar":"\u2953","ring":"\u02da","risingdotseq":"\u2253","rlarr":"\u21c4","rlhar":"\u21cc","rlm":"\u200f","rmoust":"\u23b1","rmoustache":"\u23b1","rnmid":"\u2aee","roang":"\u27ed","roarr":"\u21fe","robrk":"\u27e7","ropar":"\u2986","Ropf":"\u211d","ropf":"\ud835\udd63","roplus":"\u2a2e","rotimes":"\u2a35","RoundImplies":"\u2970","rpar":")","rpargt":"\u2994","rppolint":"\u2a12","rrarr":"\u21c9","Rrightarrow":"\u21db","rsaquo":"\u203a","Rscr":"\u211b","rscr":"\ud835\udcc7","Rsh":"\u21b1","rsh":"\u21b1","rsqb":"]","rsquo":"\u2019","rsquor":"\u2019","rthree":"\u22cc","rtimes":"\u22ca","rtri":"\u25b9","rtrie":"\u22b5","rtrif":"\u25b8","rtriltri":"\u29ce","RuleDelayed":"\u29f4","ruluhar":"\u2968","rx":"\u211e","Sacute":"\u015a","sacute":"\u015b","sbquo":"\u201a","Sc":"\u2abc","sc":"\u227b","scap":"\u2ab8","Scaron":"\u0160","scaron":"\u0161","sccue":"\u227d","scE":"\u2ab4","sce":"\u2ab0","Scedil":"\u015e","scedil":"\u015f","Scirc":"\u015c","scirc":"\u015d","scnap":"\u2aba","scnE":"\u2ab6","scnsim":"\u22e9","scpolint":"\u2a13","scsim":"\u227f","Scy":"\u0421","scy":"\u0441","sdot":"\u22c5","sdotb":"\u22a1","sdote":"\u2a66","searhk":"\u2925","seArr":"\u21d8","searr":"\u2198","searrow":"\u2198","sect":"\u00a7","semi":";","seswar":"\u2929","setminus":"\u2216","setmn":"\u2216","sext":"\u2736","Sfr":"\ud835\udd16","sfr":"\ud835\udd30","sfrown":"\u2322","sharp":"\u266f","SHCHcy":"\u0429","shchcy":"\u0449","SHcy":"\u0428","shcy":"\u0448","ShortDownArrow":"\u2193","ShortLeftArrow":"\u2190","shortmid":"\u2223","shortparallel":"\u2225","ShortRightArrow":"\u2192","ShortUpArrow":"\u2191","shy":"\u00ad","Sigma":"\u03a3","sigma":"\u03c3","sigmaf":"\u03c2","sigmav":"\u03c2","sim":"\u223c","simdot":"\u2a6a","sime":"\u2243","simeq":"\u2243","simg":"\u2a9e","simgE":"\u2aa0","siml":"\u2a9d","simlE":"\u2a9f","simne":"\u2246","simplus":"\u2a24","simrarr":"\u2972","slarr":"\u2190","SmallCircle":"\u2218","smallsetminus":"\u2216","smashp":"\u2a33","smeparsl":"\u29e4","smid":"\u2223","smile":"\u2323","smt":"\u2aaa","smte":"\u2aac","smtes":"\u2aac\ufe00","SOFTcy":"\u042c","softcy":"\u044c","sol":"/","solb":"\u29c4","solbar":"\u233f","Sopf":"\ud835\udd4a","sopf":"\ud835\udd64","spades":"\u2660","spadesuit":"\u2660","spar":"\u2225","sqcap":"\u2293","sqcaps":"\u2293\ufe00","sqcup":"\u2294","sqcups":"\u2294\ufe00","Sqrt":"\u221a","sqsub":"\u228f","sqsube":"\u2291","sqsubset":"\u228f","sqsubseteq":"\u2291","sqsup":"\u2290","sqsupe":"\u2292","sqsupset":"\u2290","sqsupseteq":"\u2292","squ":"\u25a1","Square":"\u25a1","square":"\u25a1","SquareIntersection":"\u2293","SquareSubset":"\u228f","SquareSubsetEqual":"\u2291","SquareSuperset":"\u2290","SquareSupersetEqual":"\u2292","SquareUnion":"\u2294","squarf":"\u25aa","squf":"\u25aa","srarr":"\u2192","Sscr":"\ud835\udcae","sscr":"\ud835\udcc8","ssetmn":"\u2216","ssmile":"\u2323","sstarf":"\u22c6","Star":"\u22c6","star":"\u2606","starf":"\u2605","straightepsilon":"\u03f5","straightphi":"\u03d5","strns":"\u00af","Sub":"\u22d0","sub":"\u2282","subdot":"\u2abd","subE":"\u2ac5","sube":"\u2286","subedot":"\u2ac3","submult":"\u2ac1","subnE":"\u2acb","subne":"\u228a","subplus":"\u2abf","subrarr":"\u2979","Subset":"\u22d0","subset":"\u2282","subseteq":"\u2286","subseteqq":"\u2ac5","SubsetEqual":"\u2286","subsetneq":"\u228a","subsetneqq":"\u2acb","subsim":"\u2ac7","subsub":"\u2ad5","subsup":"\u2ad3","succ":"\u227b","succapprox":"\u2ab8","succcurlyeq":"\u227d","Succeeds":"\u227b","SucceedsEqual":"\u2ab0","SucceedsSlantEqual":"\u227d","SucceedsTilde":"\u227f","succeq":"\u2ab0","succnapprox":"\u2aba","succneqq":"\u2ab6","succnsim":"\u22e9","succsim":"\u227f","SuchThat":"\u220b","Sum":"\u2211","sum":"\u2211","sung":"\u266a","sup1":"\u00b9","sup2":"\u00b2","sup3":"\u00b3","Sup":"\u22d1","sup":"\u2283","supdot":"\u2abe","supdsub":"\u2ad8","supE":"\u2ac6","supe":"\u2287","supedot":"\u2ac4","Superset":"\u2283","SupersetEqual":"\u2287","suphsol":"\u27c9","suphsub":"\u2ad7","suplarr":"\u297b","supmult":"\u2ac2","supnE":"\u2acc","supne":"\u228b","supplus":"\u2ac0","Supset":"\u22d1","supset":"\u2283","supseteq":"\u2287","supseteqq":"\u2ac6","supsetneq":"\u228b","supsetneqq":"\u2acc","supsim":"\u2ac8","supsub":"\u2ad4","supsup":"\u2ad6","swarhk":"\u2926","swArr":"\u21d9","swarr":"\u2199","swarrow":"\u2199","swnwar":"\u292a","szlig":"\u00df","Tab":"\t","target":"\u2316","Tau":"\u03a4","tau":"\u03c4","tbrk":"\u23b4","Tcaron":"\u0164","tcaron":"\u0165","Tcedil":"\u0162","tcedil":"\u0163","Tcy":"\u0422","tcy":"\u0442","tdot":"\u20db","telrec":"\u2315","Tfr":"\ud835\udd17","tfr":"\ud835\udd31","there4":"\u2234","Therefore":"\u2234","therefore":"\u2234","Theta":"\u0398","theta":"\u03b8","thetasym":"\u03d1","thetav":"\u03d1","thickapprox":"\u2248","thicksim":"\u223c","ThickSpace":"\u205f\u200a","thinsp":"\u2009","ThinSpace":"\u2009","thkap":"\u2248","thksim":"\u223c","THORN":"\u00de","thorn":"\u00fe","Tilde":"\u223c","tilde":"\u02dc","TildeEqual":"\u2243","TildeFullEqual":"\u2245","TildeTilde":"\u2248","times":"\u00d7","timesb":"\u22a0","timesbar":"\u2a31","timesd":"\u2a30","tint":"\u222d","toea":"\u2928","top":"\u22a4","topbot":"\u2336","topcir":"\u2af1","Topf":"\ud835\udd4b","topf":"\ud835\udd65","topfork":"\u2ada","tosa":"\u2929","tprime":"\u2034","TRADE":"\u2122","trade":"\u2122","triangle":"\u25b5","triangledown":"\u25bf","triangleleft":"\u25c3","trianglelefteq":"\u22b4","triangleq":"\u225c","triangleright":"\u25b9","trianglerighteq":"\u22b5","tridot":"\u25ec","trie":"\u225c","triminus":"\u2a3a","TripleDot":"\u20db","triplus":"\u2a39","trisb":"\u29cd","tritime":"\u2a3b","trpezium":"\u23e2","Tscr":"\ud835\udcaf","tscr":"\ud835\udcc9","TScy":"\u0426","tscy":"\u0446","TSHcy":"\u040b","tshcy":"\u045b","Tstrok":"\u0166","tstrok":"\u0167","twixt":"\u226c","twoheadleftarrow":"\u219e","twoheadrightarrow":"\u21a0","Uacute":"\u00da","uacute":"\u00fa","Uarr":"\u219f","uArr":"\u21d1","uarr":"\u2191","Uarrocir":"\u2949","Ubrcy":"\u040e","ubrcy":"\u045e","Ubreve":"\u016c","ubreve":"\u016d","Ucirc":"\u00db","ucirc":"\u00fb","Ucy":"\u0423","ucy":"\u0443","udarr":"\u21c5","Udblac":"\u0170","udblac":"\u0171","udhar":"\u296e","ufisht":"\u297e","Ufr":"\ud835\udd18","ufr":"\ud835\udd32","Ugrave":"\u00d9","ugrave":"\u00f9","uHar":"\u2963","uharl":"\u21bf","uharr":"\u21be","uhblk":"\u2580","ulcorn":"\u231c","ulcorner":"\u231c","ulcrop":"\u230f","ultri":"\u25f8","Umacr":"\u016a","umacr":"\u016b","uml":"\u00a8","UnderBar":"_","UnderBrace":"\u23df","UnderBracket":"\u23b5","UnderParenthesis":"\u23dd","Union":"\u22c3","UnionPlus":"\u228e","Uogon":"\u0172","uogon":"\u0173","Uopf":"\ud835\udd4c","uopf":"\ud835\udd66","UpArrow":"\u2191","Uparrow":"\u21d1","uparrow":"\u2191","UpArrowBar":"\u2912","UpArrowDownArrow":"\u21c5","UpDownArrow":"\u2195","Updownarrow":"\u21d5","updownarrow":"\u2195","UpEquilibrium":"\u296e","upharpoonleft":"\u21bf","upharpoonright":"\u21be","uplus":"\u228e","UpperLeftArrow":"\u2196","UpperRightArrow":"\u2197","Upsi":"\u03d2","upsi":"\u03c5","upsih":"\u03d2","Upsilon":"\u03a5","upsilon":"\u03c5","UpTee":"\u22a5","UpTeeArrow":"\u21a5","upuparrows":"\u21c8","urcorn":"\u231d","urcorner":"\u231d","urcrop":"\u230e","Uring":"\u016e","uring":"\u016f","urtri":"\u25f9","Uscr":"\ud835\udcb0","uscr":"\ud835\udcca","utdot":"\u22f0","Utilde":"\u0168","utilde":"\u0169","utri":"\u25b5","utrif":"\u25b4","uuarr":"\u21c8","Uuml":"\u00dc","uuml":"\u00fc","uwangle":"\u29a7","vangrt":"\u299c","varepsilon":"\u03f5","varkappa":"\u03f0","varnothing":"\u2205","varphi":"\u03d5","varpi":"\u03d6","varpropto":"\u221d","vArr":"\u21d5","varr":"\u2195","varrho":"\u03f1","varsigma":"\u03c2","varsubsetneq":"\u228a\ufe00","varsubsetneqq":"\u2acb\ufe00","varsupsetneq":"\u228b\ufe00","varsupsetneqq":"\u2acc\ufe00","vartheta":"\u03d1","vartriangleleft":"\u22b2","vartriangleright":"\u22b3","Vbar":"\u2aeb","vBar":"\u2ae8","vBarv":"\u2ae9","Vcy":"\u0412","vcy":"\u0432","VDash":"\u22ab","Vdash":"\u22a9","vDash":"\u22a8","vdash":"\u22a2","Vdashl":"\u2ae6","Vee":"\u22c1","vee":"\u2228","veebar":"\u22bb","veeeq":"\u225a","vellip":"\u22ee","Verbar":"\u2016","verbar":"|","Vert":"\u2016","vert":"|","VerticalBar":"\u2223","VerticalLine":"|","VerticalSeparator":"\u2758","VerticalTilde":"\u2240","VeryThinSpace":"\u200a","Vfr":"\ud835\udd19","vfr":"\ud835\udd33","vltri":"\u22b2","vnsub":"\u2282\u20d2","vnsup":"\u2283\u20d2","Vopf":"\ud835\udd4d","vopf":"\ud835\udd67","vprop":"\u221d","vrtri":"\u22b3","Vscr":"\ud835\udcb1","vscr":"\ud835\udccb","vsubnE":"\u2acb\ufe00","vsubne":"\u228a\ufe00","vsupnE":"\u2acc\ufe00","vsupne":"\u228b\ufe00","Vvdash":"\u22aa","vzigzag":"\u299a","Wcirc":"\u0174","wcirc":"\u0175","wedbar":"\u2a5f","Wedge":"\u22c0","wedge":"\u2227","wedgeq":"\u2259","weierp":"\u2118","Wfr":"\ud835\udd1a","wfr":"\ud835\udd34","Wopf":"\ud835\udd4e","wopf":"\ud835\udd68","wp":"\u2118","wr":"\u2240","wreath":"\u2240","Wscr":"\ud835\udcb2","wscr":"\ud835\udccc","xcap":"\u22c2","xcirc":"\u25ef","xcup":"\u22c3","xdtri":"\u25bd","Xfr":"\ud835\udd1b","xfr":"\ud835\udd35","xhArr":"\u27fa","xharr":"\u27f7","Xi":"\u039e","xi":"\u03be","xlArr":"\u27f8","xlarr":"\u27f5","xmap":"\u27fc","xnis":"\u22fb","xodot":"\u2a00","Xopf":"\ud835\udd4f","xopf":"\ud835\udd69","xoplus":"\u2a01","xotime":"\u2a02","xrArr":"\u27f9","xrarr":"\u27f6","Xscr":"\ud835\udcb3","xscr":"\ud835\udccd","xsqcup":"\u2a06","xuplus":"\u2a04","xutri":"\u25b3","xvee":"\u22c1","xwedge":"\u22c0","Yacute":"\u00dd","yacute":"\u00fd","YAcy":"\u042f","yacy":"\u044f","Ycirc":"\u0176","ycirc":"\u0177","Ycy":"\u042b","ycy":"\u044b","yen":"\u00a5","Yfr":"\ud835\udd1c","yfr":"\ud835\udd36","YIcy":"\u0407","yicy":"\u0457","Yopf":"\ud835\udd50","yopf":"\ud835\udd6a","Yscr":"\ud835\udcb4","yscr":"\ud835\udcce","YUcy":"\u042e","yucy":"\u044e","Yuml":"\u0178","yuml":"\u00ff","Zacute":"\u0179","zacute":"\u017a","Zcaron":"\u017d","zcaron":"\u017e","Zcy":"\u0417","zcy":"\u0437","Zdot":"\u017b","zdot":"\u017c","zeetrf":"\u2128","ZeroWidthSpace":"\u200b","Zeta":"\u0396","zeta":"\u03b6","Zfr":"\u2128","zfr":"\ud835\udd37","ZHcy":"\u0416","zhcy":"\u0436","zigrarr":"\u21dd","Zopf":"\u2124","zopf":"\ud835\udd6b","Zscr":"\ud835\udcb5","zscr":"\ud835\udccf","zwj":"\u200d","zwnj":"\u200c"};
