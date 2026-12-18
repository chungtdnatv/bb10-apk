const assert=require("node:assert/strict"), fs=require("node:fs"), vm=require("node:vm"), test=require("node:test");
const main=fs.readFileSync("assets/main.qml","utf8");
assert.match(main,/onThumbnail: { tv\.stop\(\)/);
assert.doesNotMatch(main,/onInvisible: tv\.stop\(\)/);
// Handlers with a ";" between them on one line fail to parse on the device: one brace block each.
assert.doesNotMatch(main,/on\w+: [^{\r\n]*; on\w+:/);
const guide=vm.createContext({});
vm.runInContext(fs.readFileSync("assets/guide.js","utf8"),guide);
test("star changes invalidate a row even at the same position",()=>{
 const model={size:()=>1,value:()=>({id:"vtv",favorite:false})};
 assert(guide.sameRows(model,[model.value()]));
 assert(!guide.sameRows(model,[{id:"vtv",favorite:true}]));
});
test("next and previous wrap at the ends",()=>{
 const calls=[];
 const c=vm.createContext({ChannelData:{channels:[{id:"a"},{id:"b"}]},tv:{currentChannelId:"a"},root:{play:id=>calls.push(id)}});
 vm.runInContext(main.slice(main.indexOf("function step"),main.indexOf("onSheetOpenChanged")),c);
 c.step(-1);c.tv.currentChannelId="b";c.step(1);
 assert.deepEqual(calls,["b","a"]);
});
test("favorites browser renders filtered results and clears empty searches",()=>{
 const q=fs.readFileSync("assets/ChannelBrowser.qml","utf8");
 const rows=[], state={favoritesMode:true, populated:false, resultCount:0, GuideLogic:guide,countLabel:{},
  tv:{visibleChannels:[{id:"b",favorite:true}],favorites:[{id:"a"},{id:"b"}]},
  channelModel:{clear:()=>rows.splice(0),append:r=>rows.push(r),size:()=>rows.length,value:i=>rows[i]}};
 state.browser=state;
 vm.runInNewContext(q.slice(q.indexOf("function refresh()"),q.indexOf("    Page {")),state);
 state.refresh();assert.deepEqual(rows.map(r=>r.id),["b"]);
 state.tv.visibleChannels=[];state.refresh();assert.equal(rows.length,0);assert.equal(state.resultCount,0);
});
