const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test')
const text=fs.readFileSync(process.argv[2],"utf8")
const c=vm.createContext({})
vm.runInContext(text.slice(text.indexOf('function ccClock('),text.indexOf('    property bool ccMenu')),c)
test('SRT UTF-8, CRLF, half-open intervals, backwards seek, gaps',()=>{
 const r=c.ccParse('\ufeff1\r\n00:00:01,000 --> 00:00:03,400\r\n<i>Xin chào</i>\r\nViệt Nam\r\n\r\n2\r\n00:00:04,000 --> 00:00:07,500\r\nBB10')
 assert.equal(c.ccAt(r,1000),'Xin chào\nViệt Nam')
 assert.equal(c.ccAt(r,3400),'')
 assert.equal(c.ccAt(r,4999),'BB10')
 assert.equal(c.ccAt(r,999),'')
})
test('VTT identifiers, position settings and overlap',()=>{
 const r=c.ccParse('WEBVTT\n\ncue-1\n01:01.200 --> 01:04.600 align:start\nA\n\n01:02.000 --> 01:03.000\nB')
 assert.equal(c.ccAt(r,62400),'A\nB')
 assert.equal(c.ccAt(r,63000),'A')
})
test('Podcasting JSON seconds, invalid input',()=>{
 assert.equal(c.ccAt(c.ccParse('{"segments":[{"startTime":1.25,"endTime":2,"body":"語"}]}'),1250),'語')
 for(const v of ['{oops','invalid','00:00:03,000 --> 00:00:01,000\nX','x'.repeat(2097153)])assert.equal(c.ccParse(v).length,0)
})
test('long episodes and demonstration',()=>{
 const r=c.ccParse(fs.readFileSync(process.argv[3],'utf8'))
 assert.equal(c.ccAt(r,5000),'Câu thứ hai · Từ 5 đến 10 giây')
 assert.equal(c.ccAt(c.ccParse('01:23:45.123 --> 01:23:48.100\nABC'),5025123),'ABC')
})
test('HTTPS timed text and Japanese/English Unicode',()=>{
 const url='https://cdn.example.org/subtitle.vtt?episode=23'
 assert.equal(c.ccSource(url,'text/vtt'),url)
 for(const bad of ['file:///notes','http://cdn.example.org/a','https://127.0.0.1/a','https://a.local/a'])assert.equal(c.ccSource(bad,''),'')
 assert.equal(c.ccSource('https://example.org/notes','text/html'),'')
 const r=c.ccParse('WEBVTT\n\n00:00.000 --> 00:02.000\nGood morning.\nおはようございます。')
 assert.equal(c.ccAt(r,123),'Good morning.\nおはようございます。')
})
test('RSS transcript field normalization and description fallback',()=>{
 const a=c.ccTranscript({transcript_url:'https://cdn.example.org/a.vtt',transcript_type:'text/vtt',transcriptLanguage:'en'})
 assert.equal(a.url,'https://cdn.example.org/a.vtt'); assert.equal(a.type,'text/vtt')
 const b=c.ccTranscript({description:'Transcript: https://cdn.example.org/japanese.srt'})
 assert.equal(b.url,'https://cdn.example.org/japanese.srt'); assert.equal(b.type,'application/x-subrip')
 assert.equal(c.ccTranscript({description:'no captions'}).url,'')
})
test('automatic transcript response cannot overwrite a later selection',()=>{
 const sent=[]
 const ctx=vm.createContext({ccTicket:0,ccSource:c.ccSource,ccNote:'',XMLHttpRequest:function(){
  this.open=()=>{};this.setRequestHeader=()=>{};this.send=()=>sent.push(this)
 }})
 ctx.playerPage=ctx
 ctx.applyCaptions=s=>ctx.applied=s
 vm.runInContext(text.slice(text.indexOf('function loadCaptions('),text.indexOf('    attachedObjects:')),ctx)
 ctx.loadCaptions('https://example.org/first.vtt')
 ctx.loadCaptions('file:///shared/downloads/second.srt')
 for(const i of [1,0]){Object.assign(sent[i],{readyState:4,status:200,responseText:'file'+i});sent[i].onreadystatechange()}
 assert.equal(ctx.applied,'file1')
})
