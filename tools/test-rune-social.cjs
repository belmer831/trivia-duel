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
return {capply,csettle,cforge,cforgeOptions,csteal,cstealOption,ccommand,cview,cpend,cpick,cquestion,cstealNotice};
`);
function fixture(patterns,types,mode='host'){
  const players=['host','alex','blair'].slice(0,patterns.length).map(pid=>({pid,name:pid,score:0,a:null}));
  const G={gid:'g',n:1,phase:'question',set:{game:'color',t:30,rounds:3,per:5},round:1,qi:1,players,
    cur:{ver:2,events:[],pats:patterns,bd:{_:types.map((t,i)=>({t,k:i+1}))},u:types.length,
    pr:Object.fromEntries(players.map(p=>[p.pid,{i:0,pen:0,x:0,st:0,sq:0,take:[],forgeAt:-3000}]))}};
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
  const markup=e.cquestion(G);assert.match(markup,/host claimed ember Fehu/);assert.match(markup,/alex claimed ember Fehu/);assert.match(markup,/class="crivals"/);assert.match(markup,/claimed ember Fehu"><span class="badge">H<\/span><\/span>/);assert.match(markup,/claimed ember Fehu"><span class="badge">A<\/span><\/span>/);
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
{
  const {G,e}=fixture([[1,2,3,4,5],[1,6,7,8,9],[2,4,6,8,10]],[1,2,...types.slice(2)]);
  const pr=G.cur.pr;
  e.capply('alex',1,10);const grab=pr.alex.take.at(-1).k;
  assert.equal(e.cstealOption(G,'host','alex').k,grab);
  assert.match(e.cquestion(G),/crival stealable/);
  e.csteal('host','alex',grab+1,15);assert.equal(pr.host.i,0);assert.equal(pr.alex.i,1);
  e.csteal('host','alex',grab,20);assert.equal(pr.host.i,1);assert.equal(pr.alex.i,0);
  assert.ok(pr.host.take.at(-1).stolen);assert.equal(e.cstealOption(G,'alex','host'),null);
  assert.match(e.cquestion(G),/You stole frost Fehu from alex/);
  // A tap dispatched before a steal must not accidentally become a wrong guess.
  e.ccommand('alex',{k:2,want:6,ms:21});assert.equal(pr.alex.pen,0);assert.equal(pr.alex.i,0);
  e.capply('blair',2,25);
  e.csteal('host','blair',pr.blair.take.at(-1).k,30);assert.equal(pr.host.i,2);assert.equal(pr.blair.i,0);
  assert.equal(pr.host.pen,0);assert.equal(G.cur.events.filter(e=>e.type==='steal').length,2);
  // A finished player is protected even if the most recent item matches.
  pr.alex.i=5;pr.alex.take=Array.from({length:5},(_,i)=>({k:100+i,stolen:false}));
  G.players[1].a={c:0};assert.equal(e.cstealOption(G,'host','alex'),null);
}
{
  const {G,e}=fixture([[0,1,2,3,4],[0,5,6,7,8]],types,'guest');
  e.cpend().t=[{s:1,k:1,ms:10},{s:2,k:1,ms:15}];
  const v=e.cview(G,'host');assert.equal(v.i,1);assert.ok(v.tapped.has(1));assert.equal(v.b.length,16);
  // A host acknowledgement makes the speculative tap disappear without doubling progress.
  G.cur.pr.host.i=1;G.cur.pr.host.sq=2;G.cur.bd._[0].claim={seen:['host'],until:350};
  assert.equal(e.cview(G,'host').i,1);
}
console.log('PASS rune grace, one claim per player, late taps, protected reforge, cooldown, repeated steals, protected stolen runes and guest optimism');
