const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/TeamsCore.js'),'utf8').replace('.pragma library','');
const USER='00000000-0000-0000-0000-000000000011';
const OTHER='00000000-0000-0000-0000-000000000012';
const TENANT='00000000-0000-0000-0000-000000000013';
const CHAT='19:synthetic@thread.v2';
function jwt(extra={}) {return 'header.'+Buffer.from(JSON.stringify({oid:USER,tid:TENANT,name:'Test User',upn:'user@example.invalid',...extra})).toString('base64url')+'.signature';}
function harness(extraIo={}) {
 const context=vm.createContext({});vm.runInContext(source,context);
 const sent=[],timers=[],events=[],cache=new Map();let now=Date.UTC(2026,10,14),aborts=0;
 const io={now:()=>now,decodeBase64Url:s=>Buffer.from(s,'base64url').toString('utf8'),
  send:(id,method,url,body,headers)=>sent.push({id,method,url,body,headers}),changed:()=>{},
  pollAfter:ms=>timers.push(ms),cancelPoll:()=>{},abortAll:()=>aborts++,saveConfig:()=>{},
  loadCache:(a,r)=>cache.get(a+'|'+r)||'',saveCache:(a,r,data)=>{cache.set(a+'|'+r,data);return true},sent:(...args)=>events.push(args)};
 Object.assign(io,extraIo);
 const api=context.create(io);
 function take(fragment) {let index=sent.findIndex(r=>r.url.includes(fragment));assert(index>=0,'missing '+fragment+' among '+sent.map(r=>r.url));return sent.splice(index,1)[0];}
 function reply(r,code,data,error='',headers={}) {api.receive(r.id,code,typeof data==='string'?data:JSON.stringify(data),error,headers);}
 function grant(scope) {const r=take('/oauth2/v2.0/token');assert(new URLSearchParams(r.body).get('scope').includes(context.SCOPES[scope]));reply(r,200,{access_token:'TOKEN_'+scope,refresh_token:'ROTATED_'+scope,expires_in:3600});return r;}
 function token(access=jwt()) {
  api.startLogin('');reply(take('/oauth2/devicecode'),200,{device_code:'DEVICE',user_code:'TEST-CODE',interval:5,expires_in:900});
  api.pollLogin();reply(take('/oauth2/token'),200,{access_token:access,refresh_token:'REFRESH',expires_in:3600});
 }
 function auth(chats=[],region='apac',claims={}) {
  token(jwt(claims));grant('csa');
  const discover=take('/api/csa/api/');assert.equal(discover.headers.Authorization,'Bearer TOKEN_csa');
  reply(discover,302,'','',{'location':'https://teams.microsoft.com/api/csa/'+region+'/api/v2/teams/users/me'});
  reply(take('/api/csa/'+region),200,{chats});assert.equal(api.state.phase,'ready');
 }
 function open(rows=[],id=CHAT){api.openChat({id,title:'Chat'});if(sent.some(r=>r.url.includes('/oauth2/v2.0/token')))grant('chat');reply(take('/messages?'),200,{messages:rows});}
 return {api,io,context,sent,timers,events,cache,take,reply,grant,token,auth,open,advance:ms=>now+=ms,aborts:()=>aborts};
}
function message(id='1700000000001',text='hello',time='2026-11-14T10:00:00.1234567Z') {
 return {id,content:text,messagetype:'Text',composetime:time,from:'https://teams.microsoft.com/api/chatsvc/apac/v1/users/ME/contacts/8:orgid:'+OTHER,imdisplayname:'Other User',clientmessageid:'700'};
}
function chat(id=CHAT) {return {id,title:'Direct Chat',isOneOnOne:true,members:[{objectId:USER,displayName:'Test User'},{objectId:OTHER,displayName:'Other User'}],lastMessage:message()};}
const IMAGE='https://as-api.asm.skype.com/v1/objects/0-ea-d8-example/views/imgo';
function imageMessage(id='image-1',url=IMAGE) {return {...message(id),messagetype:'RichText/Html',content:'<p>Ảnh mới</p><img itemtype="http://schema.skype.com/AMSImage" src="'+url+'" alt="image">'};}

test('chat image parser preserves captions and emoji, deduplicates and bounds supported images',()=>{
 const h=harness(),m=imageMessage();
 m.content+='<img src="'+IMAGE+'"><img itemtype="http://schema.skype.com/Emoji" src="'+IMAGE+'" alt="🙂">';
 const row=h.context.normalizedMessage(m);
 assert.equal(row.images.length,1);assert.equal(row.text,'Ảnh mới\n🙂');assert.equal(row.images[0].url,IMAGE);
 assert.equal(JSON.parse(row.imagesJson).length,1);
 assert.equal(h.context.messageImages({...m,deletedDateTime:'now'}).length,0);
 assert.equal(h.context.messageImages({...m,messagetype:'Text'}).length,0);
 assert.equal(h.context.messageImages({...m,content:Array.from({length:9},(_,i)=>'<img src="'+IMAGE.replace('example','example'+i)+'">').join('')}).length,4);
 assert.equal(h.context.messageImages({...m,content:'<URIObject type="Picture.1" uri="https://as-prod.asyncgw.teams.microsoft.com/v1/objects/abc-123"></URIObject>'})[0].url,'https://as-prod.asyncgw.teams.microsoft.com/v1/objects/abc-123/views/imgpsh_fullsize');
});
test('image destinations reject external hosts, credentials, unsafe paths, ports and schemes',()=>{
 const h=harness();
 for(const url of [IMAGE.replace('https:','http:'),IMAGE.replace('as-api.asm.skype.com','evil.invalid'),IMAGE.replace('as-api.asm.skype.com','as-api.asm.skype.com.evil.invalid'),IMAGE.replace('https://','https://user@'),IMAGE.replace('.com/','.com:443/'),IMAGE.replace('/imgo','/../imgo'),IMAGE.replace('/0-ea-d8-example/','/%2e%2e/'),IMAGE+'#fragment','file:///accounts/1000/shared/x.png','data:image/png;base64,AA']) {
  assert.equal(h.context.chatImageUrl(url),'',url);assert.equal(h.context.messageImages(imageMessage('x',url)).length,0,url);
 }
 assert.equal(h.context.chatImageUrl(IMAGE+'?a=1&amp;b=2'),IMAGE+'?a=1&b=2');
});
test('chat image uses a separate memory-only Skype token and native binary transport',()=>{
 const downloads=[],h=harness({sendImage:(...args)=>downloads.push(args)});h.auth();h.open([imageMessage()]);
 const auth=h.take('/api/authsvc/v1.0/authz');assert.equal(auth.method,'POST');assert.equal(auth.headers.Authorization,'Bearer '+jwt());
 assert.equal(downloads.length,0);h.reply(auth,200,{tokens:{skypeToken:'MEDIA_TOKEN',expiresIn:3600}});
 assert.equal(downloads.length,1);assert.equal(downloads[0][1],IMAGE);assert(downloads[0][2].includes(USER));assert.equal(downloads[0][3],'MEDIA_TOKEN');
 assert.equal(h.api.state.messages[0].images[0].status,'loading');
 h.api.receive(downloads[0][0],200,JSON.stringify({image:'file:///private/chat-images/test.png',width:640,height:480}),'',{});
 assert.equal(h.api.state.messages[0].images[0].status,'ready');assert.match(h.api.state.messages[0].imagesJson,/test.png/);
 assert([...h.cache.values()].every(x=>!x.includes('MEDIA_TOKEN')));
});
test('image denial has an explicit retry and never resends a message',()=>{
 const downloads=[],h=harness({sendImage:(...args)=>downloads.push(args)});h.auth();h.open([imageMessage()]);
 h.reply(h.take('/api/authsvc/'),403,{message:'denied'});assert.equal(h.api.state.messages[0].images[0].status,'error');
 assert.equal(downloads.length,0);h.api.loadMessageImages('image-1');
 h.reply(h.take('/api/authsvc/'),200,{skypeToken:{skypetoken:'MEDIA_TOKEN',expiresIn:3600}});assert.equal(downloads.length,1);
 h.api.receive(downloads[0][0],403,'','',{});assert.equal(h.api.state.messages[0].images[0].status,'error');
 h.api.loadMessageImages('image-1');assert.equal(downloads.length,2);assert(!h.sent.some(x=>x.method==='POST'&&x.url.includes('/messages')));
});
test('media 401 refreshes only once; late image completion cannot change another chat',()=>{
 const downloads=[],h=harness({sendImage:(...args)=>downloads.push(args)});h.auth();h.open([imageMessage()]);
 h.reply(h.take('/api/authsvc/'),200,{tokens:{skypeToken:'MEDIA_1'}});
 h.api.receive(downloads[0][0],401,'','',{});h.reply(h.take('/api/authsvc/'),200,{tokens:{skypeToken:'MEDIA_2'}});
 assert.equal(downloads.length,2);h.api.receive(downloads[1][0],401,'','',{});assert.equal(h.api.state.messages[0].images[0].status,'error');assert(!h.sent.some(x=>x.url.includes('/authsvc/')));
 h.api.loadMessageImages('image-1');const late=downloads[2];h.api.closeChat();h.open([message('another')],'19:another@thread.v2');
 h.api.receive(late[0],200,JSON.stringify({image:'file:///private/late.png'}),'',{});assert.equal(h.api.state.messages[0].id,'another');assert.equal(h.api.state.messages[0].images.length,0);
});
test('cached images avoid network auth; chat previews identify image-only messages',()=>{
 const h=harness({cachedChatImage:(account,url)=>'file:///private/cached.png'});const m={...imageMessage(),content:'<img src="'+IMAGE+'">'};
 h.auth([{...chat(),lastMessage:m}]);assert.equal(h.api.state.chats[0].preview,'[Ảnh]');h.open([m]);
 assert.equal(h.api.state.messages[0].images[0].status,'ready');assert(!h.sent.some(x=>x.url.includes('/authsvc/')));
});
test('image loading bounds concurrency, deduplicates shared URLs and ignores logout completions',()=>{
 const downloads=[],h=harness({sendImage:(...args)=>downloads.push(args)});h.auth();
 h.open([imageMessage('a'),imageMessage('same'),imageMessage('b',IMAGE.replace('example','second')),imageMessage('c',IMAGE.replace('example','third'))]);
 h.reply(h.take('/api/authsvc/'),200,{tokens:{skypeToken:'MEDIA_TOKEN'}});
 assert.equal(downloads.length,2);
 h.api.receive(downloads[0][0],200,JSON.stringify({image:'file:///private/one.png'}),'',{});assert.equal(downloads.length,3);
 assert(h.api.state.messages.some(x=>x.images[0].status==='ready'));
 const shared=downloads.find(x=>x[1]===IMAGE);
 if(shared[0]!==downloads[0][0])h.api.receive(shared[0],200,JSON.stringify({image:'file:///private/shared.png'}),'',{});
 assert.equal(h.api.state.messages.filter(x=>x.images[0].url===IMAGE&&x.images[0].status==='ready').length,2);
 const late=downloads[downloads.length-1];h.api.signOut();h.api.receive(late[0],200,JSON.stringify({image:'file:///private/late.png'}),'',{});
 assert.equal(h.api.state.phase,'signedOut');assert.equal(h.api.state.messages.length,0);
});

test('native login has a fixed public identifier, v1 resource and no App Registration/secret input',()=>{
 const h=harness();h.api.startLogin('');const r=h.take('/oauth2/devicecode'),p=new URLSearchParams(r.body);
 assert.equal(r.url,'https://login.microsoftonline.com/organizations/oauth2/devicecode');
 assert.equal(p.get('client_id'),'1fec8e78-bce4-4aaf-ab1b-5451cc387264');assert.equal(p.get('resource'),'https://api.spaces.skype.com');
 assert(!p.has('client_secret'));assert(!p.has('scope'));assert.equal(r.headers.Authorization,undefined);
});
test('work tenant/domain is optional; personal authority and injection are rejected',()=>{
 const h=harness();for(const tenant of ['consumers','common','x/../evil','x?test=y'])h.api.startLogin(tenant);
 assert.equal(h.sent.length,0);h.api.startLogin('company.example');assert(h.take('/devicecode').url.includes('/company.example/'));
});
test('device poll uses v1 code parameter, pending/slow_down/429 timing is respected',()=>{
 const h=harness();h.api.startLogin('');h.reply(h.take('/devicecode'),200,{device_code:'D',user_code:'C',expires_in:900,interval:'5'});
 h.api.pollLogin();let r=h.take('/oauth2/token');assert.equal(new URLSearchParams(r.body).get('code'),'D');assert(!new URLSearchParams(r.body).has('device_code'));
 h.reply(r,400,{error:'authorization_pending'});assert.equal(h.timers.pop(),5000);
 h.api.pollLogin();h.reply(h.take('/oauth2/token'),400,{error:'slow_down'});assert.equal(h.timers.pop(),10000);
 h.api.pollLogin();h.reply(h.take('/oauth2/token'),429,{error:'throttled'},'',{'retry-after':'25'});assert.equal(h.timers.pop(),25000);
});
test('expired code, cancel and late responses never establish a session',()=>{
 const h=harness();h.api.startLogin('');h.reply(h.take('/devicecode'),200,{device_code:'D',user_code:'C',expires_in:5});h.advance(6000);h.api.pollLogin();assert.equal(h.api.state.phase,'signedOut');assert.equal(h.sent.length,0);
 h.api.startLogin('');const late=h.take('/devicecode');h.api.signOut();h.reply(late,200,{device_code:'D',user_code:'C'});assert.equal(h.api.state.code,'');
});
test('policy denial is surfaced; there is no retry with a different client ID',()=>{
 const h=harness();h.api.startLogin('');h.reply(h.take('/devicecode'),400,{error:'interaction_required',error_description:'Device policy requires approved client'});
 assert.match(h.api.state.status,/approved client/);assert.equal(h.api.state.phase,'signedOut');assert.equal(h.sent.length,0);
});
test('JWT metadata alone cannot unlock cache or authenticate chat',()=>{
 const h=harness();h.token();assert.notEqual(h.api.state.phase,'ready');assert.equal(h.cache.size,0);
 h.grant('csa');h.reply(h.take('/api/csa/api/'),403,{message:'policy denied'});
 assert.equal(h.api.state.phase,'signedOut');assert.equal(h.api.state.profile,null);assert.equal(h.api.state.chats.length,0);assert.equal(h.sent.length,0);
});
test('CSA regional discovery reconstructs an allowlisted URL and preserves scope',()=>{
 const h=harness();h.auth([chat()]);assert.equal(h.api.state.profile.id,USER);assert.equal(h.api.state.chats[0].title,'Other User');
 h.api.refreshChats(false);const r=h.take('/api/csa/apac/');assert.equal(r.headers.Authorization,'Bearer TOKEN_csa');assert(!r.url.includes('graph.microsoft.com'));
});
test('external, downgrade, unknown-region and cross-service redirects cannot leak tokens',()=>{
 for(const location of ['https://evil.invalid/api/csa/apac/api/v2/teams/users/me','https://teams.microsoft.com@evil.invalid/api/csa/apac/api/v2/teams/users/me','http://teams.microsoft.com/api/csa/apac/api/v2/teams/users/me','/api/csa/unknown/api/v2/teams/users/me','/api/chatsvc/apac/v1/users/ME/conversations/19:a/messages']) {
  const h=harness();h.token();h.grant('csa');h.reply(h.take('/api/csa/api/'),302,'','',{location});assert.equal(h.sent.length,0,location);assert.equal(h.api.state.phase,'signedOut');
 }
});
test('opaque token falls back only to authenticated Graph profile then private chat',()=>{
 const h=harness();h.token('opaque-token');h.grant('profile');let r=h.take('graph.microsoft.com');assert(r.url.includes('/v1.0/me?'));assert.equal(r.headers.Authorization,'Bearer TOKEN_profile');
 h.reply(r,200,{id:USER,displayName:'User',mail:'user@example.invalid'});h.grant('csa');h.reply(h.take('/api/csa/api/'),200,{chats:[]});assert.equal(h.api.state.phase,'ready');
});
test('personal-account identity is explicitly unsupported',()=>{
 const h=harness();h.token(jwt({tid:'9188040d-6c67-4c5b-b112-36a304b66dad'}));assert.equal(h.api.state.phase,'signedOut');assert.equal(h.sent.length,0);
});
test('resource tokens are separate and refresh rotation is used for the next resource',()=>{
 const h=harness();h.auth();h.api.openChat({id:CHAT,title:'Chat'});const r=h.take('/oauth2/v2.0/token'),p=new URLSearchParams(r.body);
 assert(p.get('scope').includes('https://ic3.teams.office.com/.default'));assert.equal(p.get('refresh_token'),'ROTATED_csa');
 h.reply(r,200,{access_token:'CHAT_ACCESS',refresh_token:'CHAT_REFRESH',expires_in:3600});assert.equal(h.take('/messages?').headers.Authorization,'Bearer CHAT_ACCESS');
});
test('chat parsing handles deleted conversations, groups and chronological sorting',()=>{
 const h=harness();h.auth([chat(),{...chat('19:old@thread.v2'),title:'Group',isOneOnOne:false,lastMessage:message('1','old','2026-01-01T00:00:00Z')},{...chat('19:deleted'),isConversationDeleted:true}]);
 assert.equal(h.api.state.chats.length,2);assert.equal(h.api.state.chats[0].id,CHAT);
 assert([...h.cache.keys()].every(k=>k.includes(USER)&&k.includes(TENANT)));
 assert([...h.cache.values()].every(v=>!v.includes('REFRESH')&&!v.includes('TOKEN_')));
});
test('native IC3 messages encode chat IDs and normalize casing, literal text and HTML',()=>{
 const h=harness();h.auth();h.api.openChat({id:'19:a/b@thread.v2',title:'Chat'});h.grant('chat');let r=h.take('/messages?');assert(r.url.includes('19%3Aa%2Fb%40thread.v2'));
 h.reply(r,200,{messages:[message('1','<b>literal</b> &amp;'),{...message('2'),messagetype:'RichText/Html',content:'<p>hello<br>world</p><script>bad()</script>',composetime:undefined,composeTime:'2026-11-14T11:00:00Z'},{...message('3'),messagetype:'Control/Typing'}]});
 assert.equal(h.api.state.messages.length,2);assert.equal(h.api.state.messages[0].text,'<b>literal</b> &');assert.equal(h.api.state.messages[1].text,'hello\nworld');assert.equal(h.api.state.messages[0].sender,'Other User');
});
test('regional GET reroute is same-chat/same-resource only',()=>{
 const h=harness();h.auth();h.api.openChat({id:CHAT,title:'Chat'});h.grant('chat');let r=h.take('/messages?');
 h.reply(r,307,'','',{location:r.url.replace('/apac/','/amer/')});r=h.take('/messages?');assert(r.url.includes('/amer/'));assert.equal(r.headers.Authorization,'Bearer TOKEN_chat');h.reply(r,200,{messages:[]});
 h.api.refreshMessages(false);r=h.take('/messages?');h.reply(r,307,'','',{location:'https://evil.invalid/capture'});assert.equal(h.sent.length,0);assert.match(h.api.state.status,/không hợp lệ/);
});
test('older history pagination advances by oldest raw timestamp, stops repeating windows',()=>{
 const h=harness();h.auth();h.api.openChat({id:CHAT,title:'Chat'});h.grant('chat');let rows=Array.from({length:50},(_,i)=>message(String(100+i),'text',new Date(Date.UTC(2026,10,14,10,0,i)).toISOString()));
 h.reply(h.take('/messages?'),200,{messages:rows});assert(h.api.state.messagesMore.includes('endTime='));let firstCursor=h.api.state.messagesMore;
 h.api.refreshMessages(false);h.reply(h.take('/messages?'),200,{messages:[message('200')]});assert.equal(h.api.state.messagesMore,firstCursor);
 h.api.refreshMessages(true);h.reply(h.take('endTime='),200,{messages:rows});assert.equal(h.api.state.messagesMore,'');
});
test('stale chat responses cannot contaminate reopened or different chat',()=>{
 const h=harness();h.auth();h.api.openChat({id:CHAT,title:'Chat'});h.grant('chat');const stale=h.take('/messages?');h.api.closeChat();h.api.openChat({id:CHAT,title:'Chat'});const fresh=h.take('/messages?');
 h.reply(stale,200,{messages:[message('1','stale')]});assert.equal(h.api.state.messages.length,0);h.reply(fresh,200,{messages:[message('2','fresh')]});assert.equal(h.api.state.messages[0].text,'fresh');
});
test('send uses native chat envelope and escaped HTML; no Graph message POST',()=>{
 const h=harness();h.auth();h.open();h.api.sendMessage('  <script>x</script> & hi  ');h.api.sendMessage('duplicate');const r=h.take('/messages'),body=JSON.parse(r.body);
 assert.equal(r.method,'POST');assert.equal(r.headers.Authorization,'Bearer TOKEN_chat');assert(!r.url.includes('graph.microsoft.com'));
 assert.equal(body.from,'8:orgid:'+USER);assert.equal(body.conversationid,CHAT);assert.equal(body.messagetype,'RichText/Html');assert.equal(body.content,'&lt;script&gt;x&lt;/script&gt; &amp; hi');assert.equal(body.imdisplayname,'Test User');assert.equal(h.sent.length,0);
 h.reply(r,201,{OriginalArrivalTime:'2026-11-14T00:00:00Z'});assert.equal(h.events[0][0],true);assert.equal(h.api.state.messages.length,0,'never invent a server message ID');assert(h.take('/messages?'));
});
test('send timeout/429/403 never retries the POST or loses the draft',()=>{
 for(const code of [0,429,403]) {
  const h=harness();h.auth();h.open();h.api.sendMessage('keep draft');h.reply(h.take('/messages'),code,{message:'denied'},code===0?'timeout':'',{'retry-after':'20'});
  assert.equal(h.api.state.sending,false);assert.equal(h.events[0][0],false);assert.equal(h.sent.length,0);
  if(code===429)assert.match(h.api.state.status,/20/);
 }
});
test('HTTP success carrying a business error is not claimed as sent',()=>{
 const h=harness();h.auth();h.open();h.api.sendMessage('text');h.reply(h.take('/messages'),200,{errorCode:'Forbidden',message:'tenant denied'});assert.equal(h.events[0][0],false);assert.equal(h.sent.length,0);
});
test('UTF8/HTML-expanded send limit is applied before a request',()=>{
 const h=harness();h.auth();h.open();h.api.sendMessage('&'.repeat(6000));assert.equal(h.sent.length,0);assert.match(h.api.state.status,/chia nhỏ/);
});
test('401 renews only the same resource once and preserves other cached resources',()=>{
 const h=harness();h.auth();h.open();h.api.refreshMessages(false);h.reply(h.take('/messages?'),401,{message:'expired'});h.grant('chat');const retry=h.take('/messages?');h.reply(retry,401,{message:'still denied'});assert.equal(h.sent.length,0);
 h.api.refreshChats();assert.equal(h.take('/api/csa/apac/').headers.Authorization,'Bearer TOKEN_csa');
});
test('profile/cache isolation and logout discard late send callbacks',()=>{
 const h=harness();h.auth([chat()]);h.open([message()]);h.api.sendMessage('late');const late=h.take('/messages');h.api.signOut();h.reply(late,201,message('9','late'));assert.equal(h.events.length,0);assert.equal(h.api.state.profile,null);assert.equal(h.api.state.messages.length,0);
 h.auth([], 'apac',{oid:OTHER});assert.equal(h.api.state.messages.length,0);assert.equal(h.api.state.chats.length,0);assert([...h.cache.keys()].some(k=>k.includes(USER)));assert([...h.cache.keys()].some(k=>k.includes(OTHER)));
});
test('only supported native destinations and chat ids are usable',()=>{
 const h=harness();assert.equal(h.context.serviceFor('https://teams.microsoft.com.evil.invalid/api/csa/apac/api/v2/teams/users/me'),'');assert.equal(h.context.serviceFor('http://teams.microsoft.com/api/csa/apac/api/v2/teams/users/me'),'');assert.equal(h.context.serviceFor('https://teams.microsoft.com/api/csa/bad/api/v2/teams/users/me'),'');
 h.auth();h.api.openChat({id:'../../secret',title:'bad'});assert.equal(h.sent.length,0);
});


test('successful login persists only resumable credentials and public identity; rotated refresh is saved',()=>{
 let saved='',starts=0;const h=harness({saveSession:s=>{saved=s;return true},startBackground:()=>starts++});h.auth();
 const session=JSON.parse(saved);assert.equal(session.version,1);assert.equal(session.clientId,h.context.CLIENT_ID);assert.equal(session.refresh,'ROTATED_csa');assert.equal(session.profile.id,USER);assert.equal(starts,1);
 assert(!saved.includes('access_token'));assert(!saved.includes('TOKEN_csa'));
});
test('restore renews credentials and validates services before displaying any cached conversation',()=>{
 let saved=JSON.stringify({version:1,clientId:'1fec8e78-bce4-4aaf-ab1b-5451cc387264',tenant:'organizations',refresh:'SAVED',profile:{id:USER,tenantId:TENANT}});
 const h=harness({loadSession:()=>saved,saveSession:s=>{saved=s;return true}});
 h.api.restoreSession();assert.equal(h.api.state.phase,'connecting');assert.equal(h.api.state.chats.length,0);
 let r=h.take('/oauth2/v2.0/token');assert(new URLSearchParams(r.body).get('scope').includes('api.spaces.skype.com'));
 h.reply(r,200,{access_token:jwt(),refresh_token:'NEW_SPACES',expires_in:3600});h.grant('csa');
 h.reply(h.take('/api/csa/api/'),200,{chats:[chat()]});assert.equal(h.api.state.phase,'ready');assert.equal(h.api.state.chats[0].id,CHAT);assert.equal(JSON.parse(saved).refresh,'ROTATED_csa');
});
test('service ownership busy waits without leaking cache; restore retries after handoff',()=>{
 let stored='{"busy":true}';const h=harness({loadSession:()=>stored});assert(h.api.restoreSession());assert.equal(h.api.state.phase,'waitingSession');assert.equal(h.sent.length,0);
 stored=JSON.stringify({version:1,clientId:h.context.CLIENT_ID,tenant:'organizations',refresh:'SAVED'});h.api.restoreSession();assert.equal(h.api.state.phase,'connecting');assert.equal(h.sent.length,1);
});
test('invalid/revoked sessions require login; transient network error does not erase saved credentials',()=>{
 for(const code of [400,0]){
  let clears=0;const session=JSON.stringify({version:1,clientId:'1fec8e78-bce4-4aaf-ab1b-5451cc387264',tenant:'organizations',refresh:'SAVED'});
  const h=harness({loadSession:()=>session,clearSession:()=>{clears++;return true}});h.api.restoreSession();h.reply(h.take('/oauth2/v2.0/token'),code,{error:'invalid_grant'},code?'':'timeout');
  assert.equal(h.api.state.phase,'signedOut');assert.equal(clears,code===400?1:0);
 }
});
test('logout deletes persisted session and never reuses late renew responses',()=>{
 let clears=0;const h=harness({clearSession:()=>{clears++;return true}});h.auth();h.api.signOut();assert.equal(clears,1);assert.equal(h.api.state.phase,'signedOut');
});
test('personal-contact MRI resolves via consumer profiles; authenticated photo decorates chat and sender',()=>{
 const mri='8:live:synthetic-user',c=chat();c.members=[{objectId:USER},{mri}];c.isLastMessageFromMe=true;c.lastMessage.from='8:orgid:'+USER;
 const h=harness({enrichProfiles:true,avatar:()=> 'file:///placeholder.png'});h.auth([c]);
 assert.equal(h.api.state.chats[0].title,'Chat riêng');
 h.reply(h.take('fetchShortProfile'),200,{value:[]});h.reply(h.take('fetchFederated'),200,{value:[]});h.reply(h.take('fetchTflConsumers'),200,{resolvedUsers:[{mri,displayName:'Consumer Friend'}]});
 assert.equal(h.api.state.chats[0].title,'Consumer Friend');
 const picture=h.take('/profilepicturev2/');assert.equal(picture.headers.Authorization,'Bearer '+jwt());assert(picture.url.includes(encodeURIComponent(mri)));
 h.reply(picture,200,{avatar:'file:///private/avatar.png'});assert.equal(h.api.state.chats[0].avatar,'file:///private/avatar.png');
 const m=message();m.from=mri;m.imdisplayname='';h.open([m]);assert.equal(h.api.state.messages[0].sender,'Consumer Friend');assert.equal(h.api.state.messages[0].avatar,'file:///private/avatar.png');
});
test('HTML5 entities, astral emoji and Teams emoji alt render without corrupting literal percent strings',()=>{
 const h=harness();assert.equal(h.context.plainHtml('<div>A &ndash; B &hellip; &NotEqualTilde; &#x1f600; <emoji alt="&#x1f642;"></emoji> %#c</div>'),'A – B … ≂̸ 😀 🙂 %#c\n');
 assert.equal(h.context.plainHtml('literal &amp;lt;tag&amp;gt; %20'),'literal &lt;tag&gt; %20');
 assert.equal(h.context.plainHtml('&unrecognised; &#xD800;'),'&unrecognised; �');
});

test('handoff without saved credentials returns to usable login instead of waiting forever',()=>{
 let stored='{"busy":true}';const h=harness({loadSession:()=>stored});h.api.restoreSession();assert.equal(h.api.state.phase,'waitingSession');stored='';assert.equal(h.api.restoreSession(),false);assert.equal(h.api.state.phase,'signedOut');
});
test('emoji content wins over alt text, and bare consumer identity normalizes without orgid coercion',()=>{
 const h=harness();assert.equal(h.context.plainHtml('<emoji alt="smile">🙂</emoji><img alt="[image]" src="x">'),'🙂[image]');
 const c=chat();c.members=[{objectId:USER},{objectId:'live:synthetic-user',displayName:'Personal Friend'}];h.auth([c]);assert.equal(h.api.state.chats[0].person,'8:live:synthetic-user');assert.equal(h.api.state.chats[0].title,'Personal Friend');
});

test('safe photo setting skips image requests without losing names, session persistence or placeholders',()=>{
 let saved='';const h=harness({enrichProfiles:true,photosEnabled:()=>false,avatar:()=> 'asset:///images/avatar-0.png',saveSession:s=>{saved=s;return true}});h.auth([chat()]);
 assert.equal(h.api.state.chats[0].avatar,'asset:///images/avatar-0.png');assert(!h.sent.some(r=>r.url.includes('profilepicturev2')));assert(h.sent.some(r=>r.url.includes('fetchShortProfile')));assert(JSON.parse(saved).refresh);
 h.open([message()]);assert(!h.sent.some(r=>r.url.includes('profilepicturev2')));assert.equal(h.api.state.messages[0].avatar,'asset:///images/avatar-0.png');
});
test('Cascades initials preserve astral characters and Vietnamese letters',()=>{
 const h=harness();assert.equal(h.context.initial(' Nguyễn'),'N');assert.equal(h.context.initial('🙂 Friend'),'🙂');assert.equal(h.context.initial(''),'?' );
});

test('timestamps bypass broken BB10 locale formatting without stripping percent content',()=>{
 const h=harness();vm.runInContext("Date.prototype.toLocaleString=function(){return '%#c';}",h.context);
 const date=new Date('2026-11-14T08:07:00Z'),pad=n=>String(n).padStart(2,'0');
 const expected=pad(date.getDate())+'/'+pad(date.getMonth()+1)+'/'+date.getFullYear()+' '+pad(date.getHours())+':'+pad(date.getMinutes());
 assert.equal(h.context.displayTime('2026-11-14T08:07:00Z'),expected);assert(!h.context.displayTime('2026-11-14T08:07:00Z').includes('%#c'));assert.equal(h.context.displayTime('invalid'),'');
 assert.equal(h.context.messageText({messagetype:'Text',content:'literal %#c %20'}),'literal %#c %20');
});
test('own MRI matching is case insensitive so outgoing bubbles can dock right',()=>{
 const h=harness();h.auth([chat()]);const m=message();m.from='8:ORGID:'+USER;h.open([m]);assert.equal(h.api.state.messages[0].mine,true);
});

test('encoded sender MRIs are decoded only as identity fields, preserving literal text',()=>{
 const h=harness();h.auth([chat()]);const m=message();m.from='https://teams.microsoft.com/contacts/'+encodeURIComponent('8:orgid:'+USER);m.content='literal %20';h.open([m]);assert.equal(h.api.state.messages[0].mine,true);assert.equal(h.api.state.messages[0].text,'literal %20');
});

test('Hub is marked read only after a successful visible current message page',()=>{
 const reads=[];let foreground=true;
 const h=harness({markChatRead:(...args)=>reads.push(args),isForeground:()=>foreground});
 h.auth([chat()]);h.api.openChat({id:CHAT,title:'Chat'});h.grant('chat');
 assert.equal(reads.length,0);
 h.reply(h.take('/messages?'),500,{error:'failed'});assert.equal(reads.length,0);
 h.api.refreshMessages(false);h.reply(h.take('/messages?'),200,{messages:[message()]});
 assert.equal(reads.length,1);assert.equal(reads[0][1],CHAT);assert.equal(reads[0][2],Date.parse('2026-11-14T10:00:00.123Z'));
 foreground=false;h.api.refreshMessages(false);h.reply(h.take('/messages?'),200,{messages:[message('2')]});assert.equal(reads.length,1);
 foreground=true;h.api.refreshMessages(false);const pending=h.take('/messages?');h.api.closeChat();h.reply(pending,200,{messages:[message('3')]});assert.equal(reads.length,1);
});

test('Teams call links encode one UPN and only enable video when requested',()=>{
 const context=vm.createContext({});vm.runInContext(source,context);
 const base='https://teams.microsoft.com/l/call/0/0?users=a%2Bb%40example.org';
 assert.equal(context.callLink(' a+b@example.org ',false),base);
 assert.equal(context.callLink('a+b@example.org',true),base+'&withVideo=true');
 for(const bad of ['', 'Other User', 'a@b.org,b@c.org','a@b.org&withVideo=true','8:orgid:'+OTHER])
   assert.equal(context.callLink(bad,true),'');
});

test('only direct chats prefill the remote user principal name',()=>{
 const h=harness({enrichProfiles:true});
 h.auth([chat(),{...chat('19:group'),isOneOnOne:false}]);
 const peer={mri:'8:orgid:'+OTHER,displayName:'Other User'};
 h.reply(h.take('fetchShortProfile'),200,{value:[{...peer,userPrincipalName:'peer@example.org'}]});
 h.reply(h.take('fetchFederated'),200,{value:[peer]});
 h.reply(h.take('fetchTflConsumers'),200,{resolvedUsers:[]});
 assert.equal(h.api.state.chats.find(c=>c.id===CHAT).callUser,'peer@example.org');
 assert.equal(h.api.state.chats.find(c=>c.id==='19:group').callUser,undefined);
});

test('local filters pin stably without mutating rows and combine with search',()=>{
 const {context:c}=harness();
 const list=[{id:'a',type:'group',title:'Nhóm',preview:'Một'},
             {id:'b',type:'oneOnOne',title:'Lan',preview:'Hai',unread:true},
             {id:'c',type:'group',title:'Nhóm 2',preview:'Ba',unread:true}];
 const ids=(mode,q='')=>Array.from(c.chatResults(list,{$c:true},mode,q),r=>r.id);
 assert.deepEqual(ids(0),['c','a','b']);
 assert.deepEqual(ids(1),['c','b']);
 assert.deepEqual(ids(2,'nhóm'),['c','a']);
 assert.deepEqual(ids(3),['c']);
 assert.deepEqual(ids(1,'hai'),['b']);
 assert.equal(list[2].pinned,undefined);
});

test('draft and saved message isolation across conversation and account changes',()=>{
 const h=harness();h.auth([chat()]);
 h.api.saveDraft(CHAT,'Nội dung ✨');
 h.api.toggle('pins',CHAT);
 assert.equal(h.api.draft(CHAT),'Nội dung ✨');
 assert.equal(h.api.draft('19:other'),'');
 assert.equal(h.api.local('pins',{})['$'+CHAT],true);
 h.api.signOut();
 assert.equal(h.api.draft(CHAT),'');
 h.auth([chat()],'apac',{oid:OTHER});
 assert.equal(h.api.draft(CHAT),'');
 assert.equal(h.api.local('pins',{})['$'+CHAT],undefined);
});

test('saved snapshots remain searchable after cache eviction and can be removed',()=>{
 const h=harness();h.auth();
 const msg={id:'1',text:'Kế hoạch\nHôm nay',sender:'Lan',time:'2026-12-01T05:00:00Z'};
 const saved=h.api.toggleSaved(CHAT,msg);
 const filtered=h.context.messageResults([],saved,true,'KẾ HOẠCH');
 assert.equal(filtered.length,1);assert.equal(filtered[0].saved,true);
 assert.match(h.context.quoteText(msg),/^> Lan .*\n> Kế hoạch\n> Hôm nay\n$/);
 assert.equal(h.context.messageResults([],h.api.toggleSaved(CHAT,msg),true,'').length,0);
});

test('message dates start a new group after filtering by sender',()=>{
 const c=harness().context;
 const list=['01','01','02'].map((d,i)=>({id:String(i),sender:i?'Mai':'Lan',time:'2026-02-'+d+'T10:00:00Z',text:'a'}));
 const rows=c.messageResults(list,{},false,'');
 assert(rows[0].day);assert(!rows[1].day);assert(rows[2].day);
 assert(c.messageResults(list,{},false,'mai')[0].day);
});

test('Hub gets cached sender first and group members, never the signed-in account',()=>{
 const seen=[];
 const h=harness({observeChat:(account,row)=>{seen.push(row);return true},
   cachedAvatar:url=>url.includes(OTHER)?'file:///avatars/other.png':'file:///avatars/member.png'});
 const group={...chat('19:other'),isOneOnOne:false};
 group.members.unshift({objectId:'00000000-0000-0000-0000-000000000099'});
 h.auth([chat(),group]);
 assert.deepEqual(Array.from(seen[0].faces),['file:///avatars/other.png']);
 assert.equal(seen[0].group,false);assert.equal(seen[1].group,true);
 assert.deepEqual(Array.from(seen[1].faces),['file:///avatars/other.png','file:///avatars/member.png']);
 assert(h.api.state.chats.every(r=>r.unread));
});

test('receipt only clears the matching draft, preserving edits and failed sends',()=>{
 const h=harness();h.auth([chat()]);h.open();
 h.api.saveDraft(CHAT,'first');h.api.sendMessage('first');
 h.reply(h.take('/messages'),500,{});
 assert.equal(h.api.draft(CHAT),'first');
 h.api.sendMessage('first');h.api.saveDraft(CHAT,'second');
 h.reply(h.take('/messages'),201,{});
 assert.equal(h.api.draft(CHAT),'second');
 h.reply(h.take('/messages?'),200,{messages:[]});
 h.api.sendMessage('second');h.reply(h.take('/messages'),201,{});
 assert.equal(h.api.draft(CHAT),'');
});
test('personal mentions use identity, retain read flag and clear on logout',()=>{
 const h=harness();h.auth([chat()]);
 const tagged={...message(),properties:{mentions:JSON.stringify([{mri:'8:orgid:'+USER}])}};
 h.open([tagged,message('172','@Test User'),{...message('173'),mentions:[{mentioned:{user:{id:OTHER}}}]}]);
 const s=h.api.state;
 assert.equal(s.tagCount,1);
 h.api.readTag(s.tags[0].key);
 h.api.scanTags();h.reply(h.take('/messages?'),200,{messages:[tagged]});
 assert.equal(s.tags.length,1);assert.equal(s.tagCount,0);
 h.api.signOut();assert.equal(s.tags.length,0);
});
test('365 calendar excludes cancellations and channel posts surface mentions',()=>{
 const h=harness();h.auth([chat()]);h.api.browse('calendar');h.grant('profile');
 h.reply(h.take('/me/calendarView'),200,{value:[{subject:'meeting',start:{dateTime:'2026-11-14T12:00:00'}},{isCancelled:true}]});
 assert.equal(h.api.state.officeRows.length,1);
 h.api.browse('posts',TENANT,CHAT,'General');
 h.reply(h.take('/channels/'),200,{value:[{id:'1',mentions:[{mentioned:{user:{id:USER}}}],body:{content:'Hi'}}]});
 assert.equal(h.api.state.tagCount,1);
 h.api.browse('presence');h.reply(h.take('/me/presence'),403,{error:{message:'Denied'}});
 assert.equal(h.api.state.officeBusy,false);assert.equal(h.api.state.officeRows.length,0);
});
test('OneDrive checks tenant, waits for confirmation and stops at partial invite',()=>{
 const h=harness();h.auth([chat()]);h.open();
 const name='Teams10-00000000-0000-0000-0000-000000000010-test.jpg';
 const members=[{userId:USER},{userId:OTHER}];
 h.api.prepareFile(name);h.grant('profile');h.reply(h.take('/members'),200,{value:members});
 assert.equal(h.api.state.fileReady,false);
 members[1].tenantId=TENANT;h.api.prepareFile(name);h.reply(h.take('/members'),200,{value:members});
 assert.equal(h.api.state.fileReady,true);assert.equal(h.sent.some(r=>r.method==='PUT'),false);
 h.api.sendFile();h.reply(h.take('/drive/root:'),201,{id:'abc',webUrl:'https://test.sharepoint.com/test.jpg'});
 const invite=h.take('/invite');assert.equal(JSON.parse(invite.body).requireSignIn,true);
 h.reply(invite,207,{value:[{}]});assert.equal(h.api.state.fileBusy,false);
 assert.equal(h.sent.some(r=>r.method==='POST'&&r.url.includes('/messages')),false);
});

test('loading a chat in a 200 chat inbox does not re-observe the entire Hub',()=>{
 let observations=0,reads=0;
 const h=harness({observeChat:()=>{observations++;return true},markChatRead:()=>reads++});
 h.auth([chat(),...Array.from({length:199},(_,i)=>chat('19:other'+i+'@thread.v2'))]);
 assert.equal(observations,200);
 observations=0;
 h.open([message()]);
 assert.equal(observations,0);assert.equal(reads,1);
 assert.equal(h.api.state.chats.find(c=>c.id===CHAT).unread,false);
 assert.equal(h.api.state.chats.filter(c=>c.unread).length,199);
 h.api.closeChat();
 assert.equal(observations,0);
});

test('Cascades model batches first load, keeps unchanged rows and prepends history',()=>{
 const {syncRows}=harness().context;
 let calls=0,items=[];
 const model={clear(){calls++;items=[]},append(rows){calls++;items.push(...rows)},
   replace(i,row){calls++;items[i]=row},insert(i,rows){calls++;items.splice(i,0,...rows)},
   removeAt(i){calls++;items.splice(i,1)}};
 let rows=Array.from({length:500},(_,i)=>({id:String(i),text:'message'}));
 let last=syncRows(model,[],rows);
 assert.equal(calls,1);calls=0;
 last=syncRows(model,last,rows.map(r=>({...r})));assert.equal(calls,0);
 rows[200]={id:'200',text:'changed'};last=syncRows(model,last,rows);
 assert.equal(calls,1);assert.deepEqual(items,rows);calls=0;
 last=syncRows(model,last,[{id:'old'},...rows]);assert.equal(calls,1);
 assert.equal(items[0].id,'old');
 last=syncRows(model,last,rows.slice(0,3));assert.deepEqual(items,rows.slice(0,3));
 syncRows(model,last,[]);assert.equal(items.length,0);
});
test('restore hands back session during outages and respects Microsoft retry delay',()=>{
 let released=0;
 const h=harness({loadSession:()=>JSON.stringify({version:1,clientId:h.context.CLIENT_ID,tenant:'organizations',refresh:'SAVED'}),releaseSession:()=>released++});
 for(const [code,ms] of [[503,5000],[429,90000]]){
  h.api.restoreSession();h.reply(h.take('/oauth2/v2.0/token'),code,{},'',code===429?{'retry-after':'90'}:{});
  assert.equal(h.api.state.retryMs,ms);
 }
 assert.equal(released,2);
 h.api.restoreSession();h.reply(h.take('/oauth2/v2.0/token'),200,{access_token:jwt(),refresh_token:'NEW',expires_in:3600});h.grant('csa');
 h.reply(h.take('/api/csa/api/'),200,{chats:[chat()]});assert.equal(h.api.state.phase,'ready');assert.equal(h.api.state.retryMs,0);
});
test('poll coalesces requests, skips unchanged history and backs off on throttling',()=>{
 const h=harness();h.auth();h.open([message()]);const rev=h.api.state.messageRevision;
 h.api.pollMessages();h.api.pollMessages();h.reply(h.take('/messages?'),200,{messages:[message()]});
 assert.equal(h.api.state.messageRevision,rev);assert(!h.sent.some(r=>r.url.includes('/messages?')));
 h.api.pollMessages();h.reply(h.take('/messages?'),429,{},'',{'retry-after':'90'});
 h.api.pollMessages();assert(!h.sent.some(r=>r.url.includes('/messages?')));h.advance(90000);h.api.pollMessages();h.take('/messages?');
});
test('chat displays latest text before history completes',()=>{
 const h=harness();h.auth([chat()]);h.api.openChat({id:CHAT,title:'Chat'});
 assert.equal(h.api.state.messages[0].id,message().id);
 h.grant('chat');h.reply(h.take('/messages?'),200,{messages:[message()]});assert.equal(h.api.state.messages.length,1);
});
test('new tail follows bottom but preserves reading position in history',()=>{
 const q=fs.readFileSync(path.join(__dirname,'../assets/ChatPage.qml'),'utf8');
 for(const atEnd of [true,false]){
  let scrolls=0;
  const c=vm.createContext({mediaSheet:null,headerRevision:-1,revision:-1,latestId:'1',rows:[{id:'1'}],scrollPending:false,scrollState:{atEnd,scrolling:false},searching:false,onlySaved:false,mentionTarget:'',unseen:0,filterMessages(){},renderDelay:{restart(){}},bottomTimer:{restart(){scrolls++}}});
  vm.runInContext(q.slice(q.indexOf('    function render(state)'),q.indexOf('    function sent(')),c);
  c.render({chats:[],chatRevision:0,messagesMore:'',messages:[{id:'1'},{id:'2'}],messageRevision:1});
  assert.equal(scrolls,atEnd?1:0);assert.equal(c.unseen,atEnd?0:1);
 }
});

test('idle warmup caches ten messages and mentions without marking read',()=>{
 let reads=0;
 const h=harness({markChatRead:()=>reads++,observeChat:()=>true});
 h.auth([chat()]);
 h.api.warmNext();h.grant('profile');
 h.reply(h.take('$top=10'),200,{value:[], '@odata.nextLink':'more'});
 assert.equal(h.api.state.calendarMore,true);
 h.api.warmNext();h.api.warmNext();h.grant('chat');
 const batch=Array.from({length:10},(_,i)=>message(String(1700000000001-i),'msg'+i,'2026-11-14T10:00:0'+(9-i)+'Z'));
 batch[1].mentions=[{mentioned:{user:{id:USER}}}];
 h.reply(h.take('pageSize=10'),200,{messages:batch});
 assert.equal(h.api.state.tagCount,1);assert.equal(reads,0);
 assert.equal(h.api.state.chats[0].unread,true);
 h.api.warmNext();assert(!h.sent.some(r=>r.url.includes('/messages?')));
 h.api.openChat({id:CHAT,title:'Chat'});
 assert.equal(h.api.state.messages.length,10);assert.equal(reads,0);
 h.reply(h.take('pageSize=10'),200,{messages:batch});
 assert.equal(reads,1);assert.match(h.api.state.messagesMore,/pageSize=10.*endTime=/);
 h.api.refreshMessages(true);h.reply(h.take('endTime='),200,{messages:[message('1','older','2026-11-13T00:00:00Z')]});
 assert.equal(h.api.state.messages.length,11);
});
test('a late photo requests an icon-only update with original chat stamp',()=>{
 const events=[];
 const h=harness({enrichProfiles:true,observeChat:(a,data)=>{events.push(data);return true}});
 h.auth([chat()]);
 h.reply(h.take('/profilepicturev2/'),200,{avatar:'file:///private/other.png'});
 assert.equal(events.length,2);assert.equal(events[1].iconOnly,true);
 assert.equal(events[1].timestamp,events[0].timestamp);assert.equal(events[1].stamp,events[0].stamp);
 assert.equal(events[1].faces[0],'file:///private/other.png');
 assert([...h.cache.keys()].some(k=>k.endsWith('portrait:8:orgid:'+OTHER)));
});
test('idle preload stops on throttling and sign out invalidates pending results',()=>{
 const h=harness();h.auth([chat()]);h.api.warmNext();h.grant('profile');
 h.reply(h.take('calendarView'),403,{});h.api.warmNext();h.grant('chat');
 h.reply(h.take('pageSize=10'),429,{},'',{'retry-after':'45'});
 h.api.warmNext();assert(!h.sent.some(r=>r.url.includes('/messages?')));
 h.advance(45000);h.api.warmNext();const late=h.take('pageSize=10');
 h.api.signOut();h.reply(late,200,{messages:[message()]});
 assert(![...h.cache.keys()].some(k=>k.endsWith('preview:'+CHAT)));
});
test('reply separates the original, resolves the sender and escapes outgoing text',()=>{
 const h=harness({avatar:()=> 'asset:///images/avatar-1.png'});h.auth();
 const base=message('1700000000001','a & b');
 const r={...message('1700000000002','yes'),replyToId:base.id};
 h.open([base,r]);
 const row=h.api.state.messages.find(m=>m.id===r.id);
 assert.equal(row.quoteText,'a & b');assert(row.quoteAvatar);
 h.api.sendMessage('ok <x>',null,h.api.state.messages.find(m=>m.id===base.id));
 const sent=JSON.parse(h.take('/messages').body);
 assert.match(sent.content,/a &amp; b/);
 const parsed=h.context.normalizedMessage(sent);
 assert.equal(parsed.quoteId,base.id);assert.equal(parsed.quoteText,'a & b');assert.equal(parsed.text,'ok <x>');
});
test('Office and PDF files retain encoded paths, selection and share query parameters',()=>{
 const h=harness(),c=h.context;
 const url='https://work.sharepoint.com/docs/A B.docx?web=1&e=token';
 const m=c.normalizedMessage({...message(),properties:{files:JSON.stringify([{objectUrl:url,fileName:'A B.docx'}])},attachments:[{contentUrl:'https://1drv.ms/b/demo',name:'B.pdf'},{contentUrl:'https://work.sharepoint.com.bad.invalid/file.pdf'}]});
 const files=JSON.parse(m.filesJson);assert.equal(files.length,2);assert.equal(files[1].name,'B.pdf');
 assert.equal(c.downloadLink(files[0].url),'https://work.sharepoint.com/docs/A%20B.docx?e=token&download=1');
 assert.equal(c.downloadLink(files[1].url),'');
});
test('oversize chat image retries once using the original cache key',()=>{
 const downloads=[],h=harness({sendImage:(...args)=>downloads.push(args)});h.auth();h.open([imageMessage()]);
 h.reply(h.take('/api/authsvc/'),200,{tokens:{skypeToken:'MEDIA_TOKEN'}});
 h.api.receive(downloads[0][0],413,'','',{});
 assert.equal(downloads[1][1],IMAGE.replace('imgo','imgt1'));assert.equal(downloads[1][4],IMAGE);
 h.api.receive(downloads[1][0],415,'','',{});assert.equal(downloads.length,2);
});
test('one continuous mention feed retains chat and channel targets beyond ten',()=>{
 const c=harness().context;
 const list=Array.from({length:32},(_,i)=>({id:String(i),key:'k'+i,channel:i%2===1,seen:i>0,title:'Topic',sender:'Mai',text:'Hi'}));
 const rows=c.mentionRows(list);
 assert.equal(rows.length,32);assert.match(rows[0].title,/^●/);assert.equal(rows[31].channel,true);assert.equal(rows[30].key,'k30');
});
test('local week and month handle leap years and year rollover',()=>{
 const c=harness().context,t=new Date(2024,1,29,16).getTime();
 const week=c.calendarRange(t,1);
 assert.equal(new Date(week.start).getDay(),1);assert.equal(new Date(week.end).getDate(),4);
 assert.equal(new Date(c.calendarShift(new Date(2025,11,31).getTime(),2,1)).getFullYear(),2026);
 const month=c.calendarRows([],t,2,t);
 assert.equal(month.length,6);assert.equal(month[4].c3.label,'29');assert.equal(month[4].c3.today,true);
});
test('hour grid respects overlaps, midnight, all-day and exclusive end',()=>{
 const c=harness().context,t=new Date(2026,0,5).getTime(),hr=3600000;
 const events=[{start:t-hr,end:t+hr,title:'A'},{start:t+hr/2,end:t+2*hr,title:'B'},{start:t,end:t+24*hr,allDay:true,title:'C'}];
 const week=c.calendarRows(events,t,1,t);
 assert.equal(week[0].c0.count,1);assert.equal(week[1].c0.count,2);assert.equal(week[2].c0.count,1);assert.equal(week[3].c0.count,0);
 assert.equal(week[0].c1.count,0);
 const day=c.calendarRows(events,t,0,t);
 assert.equal(day.filter(x=>x.title).length,3);assert.equal(day[0].stamp,'Cả ngày');
});
test('calendar navigation queries the visible date interval in UTC',()=>{
 const h=harness();h.auth();const period=h.context.calendarRange(new Date(2026,0,7).getTime(),2);
 h.api.browse('calendar','','','',false,period);h.grant('profile');
 const query=new URL(h.take('/me/calendarView').url).searchParams;
 assert.equal(Date.parse(query.get('startDateTime')),period.start);assert.equal(Date.parse(query.get('endDateTime')),period.end);
});
test('HTML tables keep headings, empty cells, adjacent paragraphs and accents',()=>{
 const c=harness().context,table='<p>Báo cáo</p><table><thead><tr><th>Tên</th><th>SL</th></tr></thead>\n<tbody><tr><td><b>A &amp; B</b></td><td>0</td></tr><tr><td>東京</td><td></td></tr></tbody></table><p>Hết</p>';
 const row=c.normalizedMessage({...message(),messagetype:'RichText/Html',content:table});
 assert.equal(row.text,'Báo cáo\nTên\tSL\nA & B\t0\n東京\t—\nHết');
 assert.equal(c.messageText({messagetype:'Text',content:'<table>literal</table>'}),'<table>literal</table>');
});
function workflowAttachment(){
 return {contentType:'application/vnd.microsoft.card.adaptive',content:{type:'AdaptiveCard',body:[
  {type:'TextBlock',text:'**Duyệt đơn**'},
  {type:'ColumnSet',columns:[{type:'Column',items:[{type:'RichTextBlock',inlines:['Xin ',{text:'chào'}]}]}]},
  {type:'FactSet',facts:[{title:'Nhân viên',value:'Hà'},{title:'Tổng',value:0}]},
  {type:'TextBlock',text:'secret',isVisible:false}
 ],actions:[{type:'Action.Submit',data:{text:'never'}}]}};
}
test('Swift Workflows loaded through chat history without exposing action payloads',()=>{
 const h=harness();h.auth();
 const b64=Buffer.from(JSON.stringify({attachments:[workflowAttachment()]})).toString('base64');
 h.open([{...message(),messagetype:'RichText/Media_Card',content:'<URIObject type="SWIFT"><Swift b64="'+b64+'"/></URIObject>'}]);
 assert.equal(h.api.state.messages[0].text,'Duyệt đơn\nXin chào\nNhân viên\tHà\nTổng\t0');
});
test('Graph channel attachment, Skype properties and deleted workflow',()=>{
 const c=harness().context,a=workflowAttachment();a.content=JSON.stringify(a.content);
 const m={body:{content:'<attachment id="abc"></attachment>'},attachments:[a]};
 assert.match(c.channelText(m),/Nhân viên\tHà/);
 const native={messagetype:'RichText/Html',content:'',properties:{attachments:JSON.stringify([a])}};
 assert.match(c.normalizedMessage(native).text,/Xin chào/);
 assert.equal(c.messageText({...native,deletedDateTime:'now'}),'[Tin nhắn đã xóa]');
 assert.equal(c.messageText({messagetype:'RichText/Media_Card',content:'<Swift b64="!"/>',summary:'Fallback'}),'Fallback');
});
test('legacy connector facts and Adaptive Card Table cells preserve order',()=>{
 const c=harness().context;
 const legacy={'@type':'MessageCard',sections:[{activityTitle:'Deploy',facts:[{name:'State',value:'OK'}]}]};
 assert.equal(c.messageText({messagetype:'RichText/Html',content:JSON.stringify(legacy)}),'Deploy\nState\tOK');
 const card={type:'AdaptiveCard',body:[{type:'Table',rows:[{type:'TableRow',cells:['A','B'].map(text=>({type:'TableCell',items:[{type:'TextBlock',text}]}))}]}]};
 assert.equal(c.messageText({messagetype:'RichText/Html',content:JSON.stringify(card)}),'A\tB');
});
test('Markdown tables from plain text do not split ordinary pipes',()=>{
 const c=harness().context;
 assert.equal(c.messageText({messagetype:'Text',content:'| A | B |\n|:---|---:|\n| 1 | 2 |\nX | Y | Z'}),'A\tB\n1\t2\nX | Y | Z');
});
test('regional restore validates CSA before showing rows and primes history first',()=>{
 const saved={version:1,clientId:'1fec8e78-bce4-4aaf-ab1b-5451cc387264',tenant:'organizations',refresh:'SAVED',profile:{id:USER,tenantId:TENANT},region:'apac'};
 const h=harness({loadSession:()=>JSON.stringify(saved),primeHistory:true,enrichProfiles:true});
 h.api.restoreSession();
 const auth=h.take('/oauth2/v2.0/token');
 assert.match(auth.body,/chatsvcagg/);
 h.reply(auth,200,{access_token:jwt(),refresh_token:'rotated',expires_in:3600});
 assert.equal(h.api.state.chats.length,0);
 h.reply(h.take('/api/csa/apac/api/'),200,{chats:[chat()]});
 assert.equal(h.api.state.phase,'ready');
 h.grant('chat');h.api.openChat(h.api.state.chats[0]);
 assert.equal(h.take('/messages?').headers.Authorization,'Bearer TOKEN_chat');
 assert.equal(h.api.state.messages[0].text,'hello');
});
test('saved region fallback rediscovers Teams without posting to redirect target',()=>{
 const saved={version:1,clientId:'1fec8e78-bce4-4aaf-ab1b-5451cc387264',tenant:'organizations',refresh:'SAVED',profile:{id:USER,tenantId:TENANT},region:'emea'};
 const h=harness({loadSession:()=>JSON.stringify(saved)});h.api.restoreSession();
 h.reply(h.take('/oauth2/v2.0/token'),200,{access_token:jwt()});
 h.reply(h.take('/api/csa/emea/'),302,{},'',{location:'https://example.invalid'});
 assert.equal(h.api.state.phase,'connecting');
 h.reply(h.take('/api/csa/api/'),200,{chats:[]});
 assert.equal(h.api.state.phase,'ready');
 assert(!h.sent.some(r=>r.url.includes('example.invalid')));
});
test('new conversations use the previous snapshot as notification baseline',()=>{
 const observed=[],h=harness({observeChat:(a,row)=>observed.push(row)});
 h.auth([chat()]);assert.equal(observed[0].baseline,0);
 h.api.refreshChats();
 const added=chat('19:new@thread.v2');added.lastMessage=message('2','new','2026-11-15T12:00:00Z');
 h.reply(h.take('/api/csa/'),200,{chats:[added]});
 assert.equal(observed[1].baseline,observed[0].timestamp);
 assert(observed[1].timestamp>observed[1].baseline);
});
test('reaction counts group aliases and count a participant once per icon',()=>{
 const c=harness().context;
 const row=c.normalizedMessage({...message(),reactions:[],properties:JSON.stringify({emotions:JSON.stringify([
  {key:'like',users:[{mri:'8:orgid:'+USER},{mri:OTHER}]},{key:'👍🏻',users:[USER]},
  {key:'heart',users:[USER]},{key:'angry',users:[]}
 ])})});
 const r=c.reactionBadges(row.reactions);
 assert.equal(r.length,2);assert.equal(r[0].count,2);assert.equal(r[0].icon,'1f44d');
 assert.equal(r[1].count,1);assert.equal(r[1].icon,'2764');
});
test('Graph reactions, aggregate counts and legacy cached labels',()=>{
 const c=harness().context,person={user:{user:{id:USER}}};
 const result=c.reactionBadges(c.reactionSummary({reactions:[
  {reactionType:'❤️',...person},{reactionType:'heart',...person},
  {reactionType:'laugh',count:8,users:[USER]},{reactionType:'surprised',count:0}
 ]}));
 assert.equal(result.length,2);assert.equal(result[0].count,1);assert.equal(result[1].count,8);
 assert.equal(c.reactionBadges('like 2  sad 3')[1].icon,'1f622');
 assert.equal(c.reactionSummary({deletedDateTime:'now',reactions:[{reactionType:'like'}]}),'');
 for(const kind of c.reactionKinds)assert(fs.existsSync(path.join(__dirname,'../assets/images/emoji-mini',kind[0]+'.png')));
});
