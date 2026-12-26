// Run with node tools/test-rune-social.cjs. Test the actual host engine with a deterministic fake clock.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const code=html.slice(html.indexOf('const isColor='),html.indexOf('// ---- Link Four:'));
const make=new Function('G','mode','PID','clock','scheduled',`
let qKey="g:1:0",t0=0,myAns=null,night={},lastCount=0;
const esc=s=>String(s),badge=p=>'<span class="badge">'+p.name[0].toUpperCase()+'</span>',shortName=p=>p.name||p.pid,playerTag=p=>p.name||p.pid,fresh=()=>true;
const now=()=>clock.at,V=()=>G,held=()=>false,render=()=>{},publish=()=>{},sfx=()=>{},guestSend=()=>{};
const setTimeout=(f,ms)=>scheduled.push({f,at:now()+ms});
const answer=(pid,c,ms,x)=>{G.players.find(p=>p.pid===pid).a={c,ms,x}};
${code}
return {capply,csettle,cforge,cforgeOptions,crefill,ccommand,cview,cpend,cpick,cquestion};
`);
function fixture(patterns,types,mode='host'){
  const players=['host','alex','blair'].slice(0,patterns.length).map(pid=>({pid,name:pid,score:0,a:null}));
  const G={gid:'g',n:1,phase:'question',set:{game:'color',t:30,rounds:3,per:5},round:1,qi:1,players,
    cur:{ver:3,events:[],pats:patterns,bd:{_:types.map((t,i)=>({t,k:i+1}))},u:types.length,
    pr:Object.fromEntries(players.map(p=>[p.pid,{i:0,pen:0,x:0,st:0,sq:0,forgeAt:-3000}]))}};
  const clock={at:10},scheduled=[],e=make(G,mode,'host',clock,scheduled);
  const advance=ms=>{clock.at+=ms;for(const job of scheduled.filter(j=>!j.done&&j.at<=clock.at)){job.done=true;job.f()}};
  return {G,e,clock,advance};
}
const types=[0,5,5,6,7,8,9,10,11,12,13,14,15,6,7,8];
{
  const {G,e,advance}=fixture([[0,1,2,3,4],[0,5,6,7,8],[5,0,1,2,3]],types);
  const pr=G.cur.pr,b=G.cur.bd._;
  e.capply('host',1,10);assert.equal(pr.host.i,1);assert.equal(b[0].k,1);
  advance(120);e.capply('alex',1,130);assert.equal(pr.alex.i,1);
  e.capply('alex',1,130);assert.equal(pr.alex.i,1);assert.equal(pr.alex.pen,0);
  e.capply('blair',1,140);assert.equal(pr.blair.pen,0);assert.equal(pr.blair.st,1);
  assert.deepEqual(G.cur.events.filter(e=>e.type==='claim').map(e=>e.pid),['host','alex']);
  const markup=e.cquestion(G);
  assert.match(markup,/class="crivals"/);
  assert.doesNotMatch(markup,/host claimed/);
  assert.match(markup,/--offset:0"[^>]*alex claimed ember Fehu"><span class="badge">A<\/span>/);
  const guest=pid=>make(G,'guest',pid,{at:140},[]).cquestion(G);
  const alex=guest('alex'),blair=guest('blair');
  assert.doesNotMatch(alex,/alex claimed/);
  assert.match(alex,/host claimed ember Fehu"><span class="badge">H<\/span>/);
  assert.equal(blair.match(/class="cclaimbadge"/g).length,2);
  advance(230);assert.equal(b.length,16);assert.ok(!b.some(c=>c.k===1));
  e.capply('blair',1,370);assert.equal(pr.blair.st,2);assert.equal(pr.blair.pen,0);
}
{
  const {G,e,advance}=fixture([[1,2,3,4,5],[5,6,7,8,9],[6,1,2,3,4]],types);
  const b=G.cur.bd._,before=b.slice();
  assert.ok(e.cforgeOptions(G,'host').ok);
  assert.ok(e.cforgeOptions(G,'alex').ok);
  e.cforge('alex'); // Alex already has their target on the board.
  assert.equal(b.length,16);const changed=b.filter((c,i)=>c!==before[i]);
  assert.equal(changed.length,2);
  for(const [i,c] of b.entries())if(c!==before[i]){
    assert.ok(c.forged);assert.notEqual(c.t,before[i].t);
    assert.ok(![1,5,6].includes(before[i].t));
  }
  assert.equal(G.cur.pr.alex.pen,0);assert.equal(G.cur.pr.alex.i,0);
  const current=JSON.stringify(b);e.cforge('alex');assert.equal(JSON.stringify(b),current);
  advance(3001);assert.equal(e.cforgeOptions(G,'alex').wait,0);
}
for(const mode of ['solo','local']){
  const {G,e}=fixture([[0,1,2,3,4],[0,5,6,7,8]].slice(0,mode==='solo'?1:2),types,mode);
  if(mode==='local')G.cur.bd={host:G.cur.bd._,alex:G.cur.bd._.map(c=>({...c,k:c.k+16}))};
  e.capply('host',1,10);
  if(mode==='local')e.capply('alex',17,20);
  assert.ok(G.players.every(p=>G.cur.pr[p.pid].i===1));
  assert.doesNotMatch(e.cquestion(G),/cclaimbadge/);
}
const pat=[[0,1,2,3,4],[5,6,7,8,9],[6,1,2,3,4]];
const patterns=()=>pat.map(a=>[...a]);
{
  const {G,e,advance}=fixture(patterns(),types);
  const b=G.cur.bd._,pr=G.cur.pr;
  b[6]={k:7,kind:'curse'};
  assert.match(e.cquestion(G),/ccurse/);
  e.capply('host',7,10);e.capply('host',7,15);
  assert.equal(pr.host.i,1);assert.equal(pr.host.pen,0);
  assert.equal(G.cur.events[0].t,0);
  assert.equal(e.cforgeOptions(G,'alex').free.includes(6),false);
  advance(349);assert.equal(b[6].kind,'curse');
  advance(1);const bait=b[6];
  assert.equal(bait.kind,'wild');assert.notEqual(bait.k,7);
  assert.deepEqual(bait.owners,['host']);
  assert.equal(e.cforgeOptions(G,'host').free.includes(6),false);
  assert.match(e.cquestion(G),/Your trap, locked" disabled/);
  assert.match(e.cquestion(G),/class="cward"/);
  const other=make(G,'guest','alex',{at:360},[]);
  assert.match(other.cquestion(G),/Wild, matches your next rune/);
  assert.doesNotMatch(other.cquestion(G),/cward|planted|Your trap|steal/i);
  e.capply('host',bait.k,361);
  assert.equal(pr.host.i,1);assert.equal(bait.claim,undefined);
  e.capply('alex',7,362);assert.equal(pr.alex.i,0); // Original tap too late.
  // Gravity carries the trap with its stone. Its old grid coordinate is safe.
  e.capply('blair',11,363);advance(350);assert.equal(b[10],bait);
  e.capply('alex',bait.k,715);
  assert.equal(pr.alex.i,1);assert.equal(pr.alex.pen,0);assert.equal(pr.alex.x,0);
  assert.equal(G.cur.pats[1][0],5);assert.notEqual(G.cur.pats[1][1],6);
  assert.deepEqual([...G.cur.pats[1]].sort(),pat[1]);
  assert.deepEqual(G.cur.pats[0],pat[0]);
  assert.match(other.cquestion(G),/host hexed you!/);
  assert.match(other.cquestion(G),/hexmove/);
  assert.match(e.cquestion(G),/You hexed alex!/);
  // A tap sent against the old target cannot become a miss.
  e.ccommand('alex',{k:2,want:6,ms:720});
  assert.equal(pr.alex.pen,0);assert.equal(pr.alex.i,1);
  e.capply('blair',bait.k,721);
  assert.equal(pr.blair.i,1);assert.deepEqual(G.cur.pats[2],pat[2]);
  assert.equal(G.cur.events.filter(x=>x.type==='hex').length,1);
  advance(350);assert.ok(!b.some(c=>c.kind));
}
{
  // All simultaneous curse claimants are protected, not just the first.
  const {G,e,advance}=fixture(patterns(),types);
  const b=G.cur.bd._;b[3]={kind:'curse',k:4};
  e.capply('alex',4,10);advance(349);e.capply('host',4,359);advance(1);
  assert.deepEqual(b[3].owners,['alex','host']);
  assert.deepEqual(G.cur.events.map(e=>e.t),[5,0]);
  e.capply('host',b[3].k,361);e.capply('alex',b[3].k,362);
  assert.equal(G.cur.pr.host.i,1);assert.equal(G.cur.pr.alex.i,1);
  e.capply('blair',b[3].k,363);
  assert.equal(G.cur.pr.blair.i,1);assert.notEqual(G.cur.pats[2][1],1);
}
{
  const {G,e,advance}=fixture(patterns().slice(0,2),types);
  const b=G.cur.bd._;b[2]={kind:'curse',k:3};
  e.capply('alex',3,10);e.capply('host',3,15);advance(350);
  assert.ok(!b.some(c=>c.kind)); // No eligible victim. Refill normally.
  assert.equal(G.cur.pr.host.i,1);assert.equal(G.cur.pr.alex.i,1);
}
for(const i of [1,2,3,4]){
  const {G,e}=fixture(patterns(),types);
  const pr=G.cur.pr.alex;pr.i=i;
  G.cur.bd._[0]={kind:'wild',k:1,owners:['host']};
  e.capply('alex',1,2000);
  assert.equal(pr.i,i+1);assert.equal(pr.pen,0);
  const after=G.cur.pats[1],next=i+1;
  assert.deepEqual(after.slice(0,next),pat[1].slice(0,next));
  assert.deepEqual([...after].sort(),pat[1]);
  if(i<3)assert.notEqual(after[next],pat[1][next]);
  else assert.deepEqual(after,pat[1]);
  assert.equal(G.cur.events.some(e=>e.type==='hex'),i<3);
  if(i===4)assert.deepEqual(G.players[1].a,{c:0,ms:2000,x:0});
}
{
  const {G,e,advance}=fixture(patterns(),types);
  const b=G.cur.bd._;b[5]={kind:'wild',k:6};
  const other=make(G,'guest','alex',{at:20},[]);
  other.cpend().t=[{s:1,k:6,want:5,ms:19}];
  assert.equal(other.cview(G,'alex').i,1);assert.equal(other.cview(G,'alex').pen,0);
  e.capply('host',6,10);e.capply('alex',6,180);
  assert.deepEqual(G.cur.events.map(e=>e.t),[0,5]);
  assert.deepEqual(G.cur.pats,pat);
  advance(350);assert.ok(!b.some(c=>c.kind));
}
for(const mode of ['solo','local','host']){
  const {G,e}=fixture(patterns(),types,mode);
  const players=G.players=G.players.slice(0,mode==='solo'?1:mode==='local'?2:3);
  for(let n=0;n<120;n++){
    const cur=G.cur=e.cpick(players);
    assert.equal(cur.ver,3);
    for(const [key,b] of Object.entries(cur.bd)){
      const plan=cur.schedule[key],special=b.filter(c=>c.kind);
      assert.equal(special.length+Number(!!plan),1);assert.equal(b.length,16);
      if(mode!=='host')assert.equal((plan||special[0]).kind,'wild');
      cur.pats.forEach((a,i)=>{if(key==='_'||players[i].pid===key)assert.ok(b.some(c=>c.t===a[0]))});
      if(plan){
        const count=plan.after;assert.ok([1,2].includes(count));
        for(let j=0;j<count;j++)e.crefill(cur,key,15);
        assert.equal(b.filter(c=>c.kind).length,1);assert.equal(b[3].kind,plan.kind);
        assert.equal(cur.schedule[key],undefined);
      }
    }
  }
}
{
  const {G,e}=fixture([[0,1,2,3,4],[0,5,6,7,8]],types,'guest');
  e.cpend().t=[{s:1,k:1,ms:10},{s:2,k:1,ms:15}];
  const v=e.cview(G,'host');assert.equal(v.i,1);assert.ok(v.tapped.has(1));assert.equal(v.b.length,16);
  // A host acknowledgement makes the speculative tap disappear without doubling progress.
  G.cur.pr.host.i=1;G.cur.pr.host.sq=2;G.cur.bd._[0].claim={seen:['host'],until:350};
  assert.equal(e.cview(G,'host').i,1);
}
console.log('PASS rune grace, one claim per player, late taps, protected reforge, cooldown, Wild and Cursed deals, private trap indicators, shared pickups, shuffling and guest prediction');
