// Test the production clue action/state machine without a browser or network.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const html=read('index.html'),source=html.slice(html.indexOf('const isLink='),html.indexOf('function lscore('));
const make=new Function(`
let mode='solo',PID='p',qKey='g:1:0',myAns=null,night={},t0=0,timeoutT,clock=1000,popup=null;
const V=()=>G,now=()=>clock,held=()=>false,isOnline=()=>false;
const ls={get:()=>[],set:()=>{}},sfx=()=>{},render=()=>{},publish=()=>{},fresh=()=>false,crnd=()=>0,cmix=a=>a;
const setTimeout=(f,ms)=>({f,ms}),clearTimeout=()=>{};
const lshowClue=(s,k,cost,press)=>popup={k,cost,...(press?{x:press.clientX}:{})};
const pickAnswer=()=>{myAns={c:-1}};
${read('links.js')}
${source}
const G={gid:'g',n:1,phase:'question',set:{game:'link',t:240},players:[{pid:PID}]};
G.cur=lpick(G.players);
return {G,lclue,ltap,lmine:()=>lmine(G),popup:()=>popup,clock:v=>clock=v};
`);
const e=make(),m=e.lmine();
e.ltap(0);e.ltap(4);assert.deepEqual(m.sel,[0,4]);
e.lclue();assert.deepEqual(m.sel,[]);assert.equal(m.clueMode,true);assert.equal(m.spent,0);
e.lclue();assert.equal(m.clueMode,false);assert.equal(m.spent,0);
e.lclue();e.ltap(4);assert.deepEqual(e.popup(),{k:4,cost:30});assert.equal(m.clueMode,false);assert.deepEqual(m.sel,[]);assert.equal(m.spent,30);
e.lclue();e.ltap(4);assert.deepEqual(e.popup(),{k:4,cost:0});assert.equal(m.hints.length,1);
e.lclue();e.ltap(5);assert.deepEqual(e.popup(),{k:5,cost:30});assert.equal(m.spent,60);
e.lclue();e.ltap(8);assert.equal(m.spent,90);
e.clock(121000);e.lclue();e.ltap(12);assert.deepEqual(e.popup(),{k:12,cost:null});assert.equal(m.spent,90);
e.lclue();e.ltap(6);assert.deepEqual(e.popup(),{k:6,cost:null});assert.equal(m.hints.length,3);
e.lclue();e.ltap(4);assert.deepEqual(e.popup(),{k:4,cost:0});assert.equal(m.spent,90);
e.ltap(1);assert.deepEqual(m.sel,[1]);assert.equal(m.x,0);
assert.match(html,/<button type="button" class="btn2" id="lclue" data-a="lclue" aria-pressed=/);
assert.doesNotMatch(html,/lclueDialog|lclue-dialog/);
e.ltap(4,{clientX:27});assert.deepEqual(e.popup(),{k:4,cost:0,x:27});
assert.deepEqual(m.sel,[1,4]);assert.equal(m.spent,90);
e.ltap(4,{clientX:42});assert.deepEqual(e.popup(),{k:4,cost:0,x:42});
assert.deepEqual(m.sel,[1]);assert.equal(m.spent,90);
e.ltap(1);e.ltap(5);e.ltap(6);e.ltap(7);e.ltap(4);
assert.deepEqual(m.f,[1]);assert.equal(m.spent,90); // A fourth tap still solves the group.
const position=new Function(html.slice(html.indexOf('function ltipPosition('),html.indexOf('function lshowClue('))+';return ltipPosition')();
for(const w of [320,375,390,430,768]){
  const view={left:0,right:w,top:48};
  for(const left of [10,w/2-35,w-80])for(const top of [55,180,480]){
    const tile={left,right:left+70,top,bottom:top+48};
    for(const width of [80,240,w-16])for(const x of [undefined,left+8,left+65]){
      const pos=position(tile,width,34,x,view);
      assert.ok(pos.left>=8&&pos.left+width<=w-8);
      assert.ok(pos.left+pos.arrow>=tile.left&&pos.left+pos.arrow<=tile.right);
      assert.equal(pos.below,top===55);
      assert.equal(pos.top,pos.below?tile.bottom+8:tile.top-42);
    }
  }
}
assert.match(html,/lwatchcallout[\s\S]*Who needs your help/);
console.log('PASS clue mode, deselection, cancel, bubble positioning, per-word time charge, free tap reminders, late rejection and solving');
