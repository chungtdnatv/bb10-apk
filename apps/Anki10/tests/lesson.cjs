const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const Lesson=vm.createContext({});
vm.runInContext(fs.readFileSync("assets/Lesson.js","utf8"),Lesson);
const en={title:"Anh · Food",fresh:24,review:0,learn:0};
const jp={title:"Nhật · Food",fresh:2,review:1,learn:0};
const done={title:"My deck",fresh:0,review:0,learn:0};
test("prioritize reviews, preserve custom decks, ignore completed decks",()=>{
 assert.equal(Lesson.library([en,jp,done],"").pick,jp);
 assert.equal(Lesson.library([en,jp,done],"Anh").pick,en);
 assert.equal(Lesson.library([en,jp,done],"Nhật").rows.length,1);
 assert.equal(Lesson.library([done],"").rows.length,1);
 assert.equal(Lesson.library([done],"").pick,null);
 assert.equal(Lesson.interval("10m"),"10 phút");
 assert.equal(Lesson.interval("1d"),"1 ngày");
});
test("limit sessions to ten, undo last answer, continue into next available deck",()=>{
 const q=fs.readFileSync("assets/main.qml","utf8");
 const c=vm.createContext({Lesson,working:false,mode:"study",language:"",studying:true,player:{reset(){}},cardScroll:{scrollToPoint(){}},ScrollAnimation:{None:0},
 call:key=>key==="decks"?{rows:[done,jp]}:{id:42}});
 vm.runInContext(q.slice(q.indexOf("function begin"),q.indexOf("property int editId"))+
 q.slice(q.indexOf("function rate"),q.indexOf("function edit")),c);
 c.next=id=>{c.item={id:id||1};};
 c.begin(en);assert.equal(c.goal,10);
 for(let i=0;i<10;i++){c.revealed=true;c.rate(3);}
 assert.equal(c.done,10);assert.equal(c.item.id,undefined);
 c.undo();assert.equal(c.done,9);assert.equal(c.item.id,42);
 c.another();assert.equal(c.deck,jp.title);assert.equal(c.goal,3);assert.equal(c.done,0);
});
const quiz=vm.createContext({});
vm.runInContext(fs.readFileSync("assets/Practice.js","utf8"),quiz);
test("quiz options are distinct and include the answer in either direction",()=>{
 const rows=Array.from({length:20},(_,i)=>({a:"front"+i,b:"back"+i}));
 for(const reverse of [true,false]){
  const round=quiz.questions(rows,reverse);
  assert.equal(round.length,10);
  for(const question of round){
   assert.equal(new Set(question.options).size,4);
   assert(question.options.includes(question.answer));
   assert(question.prompt.startsWith(reverse?"back":"front"));
  }
 }
 assert.equal(quiz.questions([{a:"a",b:"x"},{a:"a",b:"y"}],false).length,0);
});
test("accept reading or translation, retain accents",()=>{
 assert(quiz.matches(" ME ","me\nmắt"));
 assert(quiz.matches("mắt","me\nmắt"));
 assert(!quiz.matches("mat","me\nmắt"));
 assert(!quiz.matches("","me\nmắt"));
});
test("misses only counted once, repeat clears previous score",()=>{
 const q=fs.readFileSync("assets/PracticeSheet.qml","utf8");
 const c=vm.createContext({current:{answer:"yes"},typing:false,misses:[],checkedAnswer:false,answer:{},scroll:{scrollToPoint(){}},ScrollAnimation:{None:0}});
 vm.runInContext(q.slice(q.indexOf("function run"),q.indexOf("    Page {")),c);
 c.submit("no");c.submit("no");assert.equal(c.misses.length,1);
 c.run(c.misses);assert.equal(c.batch.length,1);assert.equal(c.misses.length,0);
 c.submit("yes");assert(c.correct);
});
