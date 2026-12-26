// Run with node tools/test-link-skip.cjs. Exercise the production scoring and reveal path.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const section=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
const make=new Function('G','mode','night','changing','waiting',`
const isLink=s=>s?.set?.game==="link",isWord=s=>s?.set?.game==="word",held=()=>waiting,away=p=>p.pid==="away";
const points=()=>999,expire=()=>{throw Error("Unexpected Wordplay expiry")};
const go=phase=>{G.phase=phase;G.step++};
const holdT=null,hostTimeoutT=null,awayT=null;
${section('const lcanSkip=','const lcanGive=')}
${section('function lscore(){','const lcount=')}
${section('function lskip(){','function advance(){')}
${section('function roundWinner(s,i)','function roundsWon(')}
return {lcanSkip,lskip,toReveal,roundWinner};
`);
function fixture(solved=false){
  const players=['host','guest','away'].map(pid=>({pid,score:500,rs:[500,0],a:null}));
  if(solved)players[1].a={c:0,ms:30000,p:0};
  players[2].a={c:-1,ms:42000,p:0}; // already gave up
  return {phase:'question',step:4,round:2,set:{game:'link',t:120},players,
    cur:{pr:{host:{f:[0,1]},guest:{f:solved?[0,1,2,3]:[1]},away:{f:[2]}}}};
}
{
  const G=fixture(),e=make(G,'host',{},false,false);
  assert.ok(e.lcanSkip(G));e.lskip();
  assert.equal(G.cur.skipped,true);assert.equal(G.phase,'reveal');
  assert.deepEqual(G.players.map(p=>p.a.p),[0,0,0]);
  assert.deepEqual(G.players.map(p=>p.score),[500,500,500]);
  assert.equal(e.roundWinner(G,1),null);
  e.lskip();e.toReveal();assert.equal(G.step,5); // repeated taps and late answers cannot award again
}
{
  const G=fixture(true),e=make(G,'host',{},false,false);
  e.lskip();assert.deepEqual(G.players.map(p=>p.a.p),[0,1750,0]);
  assert.equal(e.roundWinner(G,1).pid,'guest');
  assert.deepEqual(G.players.map(p=>p.score),[500,2250,500]);
  // A normal subsequent board still gets partial-credit scoring.
  G.phase='question';G.round++;G.cur={pr:{host:{f:[0,1]},guest:{f:[0]},away:{f:[]}}};
  for(const p of G.players){p.a=null;p.rs.push(0)}
  e.toReveal();assert.deepEqual(G.players.map(p=>p.a.p),[400,200,0]);
}
for(const [mode,night,changing,waiting] of [['guest',{},false,false],['solo',{},false,false],['host',{ended:true},false,false],['host',{},true,false],['host',{},false,true]]){
  const G=fixture(),e=make(G,mode,night,changing,waiting);
  assert.equal(e.lcanSkip(G),false);e.lskip();assert.equal(G.phase,'question');assert.equal(G.cur.skipped,undefined);
}
{
  const G=fixture(),e=make(G,'host',{},false,false);
  G.set.game='trivia';e.lskip();assert.equal(G.phase,'question');
  G.set.game='link';G.phase='spin';e.lskip();assert.equal(G.phase,'spin');
}
console.log('PASS skipped boards give zero to all unfinished, no coin for all-zero, solved scores preserved, host-only and ordinary scoring unchanged');
