// Run the production room, rendering and game logic with independent phone storage,
// a shared clock and an in-memory MQTT broker. No external services or real delays.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const src=read('index.html').split('<script>\n{\nconst CATS=')[1].split('</script>')[0];
let t,jobs=new Set(),clients=[];
function after(f,ms=0,repeat=false){
  const j={f,ms,at:t+ms,repeat};jobs.add(j);return j;
}
async function run(ms){
  const end=t+ms;
  for(let n=0;n<100000;n++){
    await Promise.resolve();await Promise.resolve();
    const j=[...jobs].filter(j=>j.at<=end).sort((a,b)=>a.at-b.at)[0];
    if(!j){t=end;return}
    t=j.at;if(j.repeat)j.at+=j.ms;else jobs.delete(j);
    j.f();
  }
  throw Error('Runaway timer');
}
function connect(){
  const c={events:{},connected:true,on(k,f){this.events[k]=f},subscribe(k){this.topic=k},
    publish(k,payload){
      for(const other of clients)if(other.connected&&other.topic===k)after(()=>other.events.message(k,payload),2);
    },
    end(){this.connected=false}
  };
  clients.push(c);after(()=>c.events.connect(),1);return c;
}
function phone(name,store=new Map()){
  const elems=new Map(),events={},noop=()=>{};
  const elem=()=>({
    style:{setProperty:noop},classList:{toggle:noop,add:noop},events:{},setAttribute:noop,
    querySelector:()=>null,querySelectorAll:()=>[],addEventListener(k,f){this.events[k]=f},
    append:noop,close(){this.open=false},showModal(){this.open=true}
  });
  const get=id=>{if(!elems.has(id))elems.set(id,elem());return elems.get(id)};
  const storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const ctx={
    console,Image:class {},Date:class extends Date{static now(){return 1700000000000+t}},performance:{now:()=>t},
    setTimeout:after,clearTimeout:j=>jobs.delete(j),setInterval:(f,x)=>after(f,x,true),clearInterval:j=>jobs.delete(j),
    requestAnimationFrame:noop,scrollTo:noop,scrollY:0,location:{hash:'',protocol:'http:'},
    addEventListener(k,f){events[k]=f},matchMedia:()=>({matches:true}),navigator:{},localStorage:storage,sessionStorage:storage,
    document:{getElementById:get,querySelector:get,body:elem(),createElement:elem,addEventListener:noop},
    TD_BROKERS:['local'],mqtt:{connect}
  };
  ctx.window=ctx;vm.createContext(ctx);
  for(const f of ['night.js','words.js','links.js','questions.js','net.js'])vm.runInContext(read(f),ctx);
  const probe=`window.probe={
    state:()=>V(),seat:()=>PID,code:()=>code,night:()=>night,start:()=>t0,panel:()=>panel,mode:()=>mode,
    setup:name=>draft.name=name,hostGame,join:code=>connectRoom(false,code),
    begin:(game,settings)=>{Object.assign(draft,settings);toLobby(game);startFromSetup()},
    active:()=>activeP(V()).pid,answerNow:()=>pickAnswer(PID,0),team:()=>team(V()),
    resume:()=>nightAction("resume"),exit:()=>nightAction("exit-match"),
    tap:k=>ctap(PID,k),forge:()=>creforge(PID),publish,
    targets:()=>ctargets(V(),"_"),watch:()=>lwatchTargets(V()),lk:()=>LK,
    bestKey,advance,ltap,lclue,lchoose,lsuggest,expire,guestSend,useClue,roundWinner
  };let updWaiting=false;`;
  vm.runInContext('{\nconst CATS='+src.replace('let updWaiting=false;',probe),ctx);
  const p=ctx.probe;p.setup(name);
  return Object.assign(p,{store,html:()=>get('app').innerHTML,close:()=>events.pagehide({persisted:false}),
    quit(){get('exitGame').events.click();assert.equal(p.panel(),'confirm-exit');p.exit()}
  });
}
async function launch(game,num=2,settings={},legacyRunes=false){
  t=1000;jobs.clear();clients=[];
  const h=phone('Host'),guests=['Alex','Blair'].slice(0,num-1).map(name=>phone(name));
  const p=h.hostGame();await run(500);await p;
  for(const g of guests){const q=g.join(h.code());await run(2000);await q}
  assert.equal(h.state().players.length,num);
  if(legacyRunes){guests[0].guestSend({runeVer:null});await run(250)}
  h.begin(game,settings);await run(4100);
  for(const g of [h,...guests])assert.equal(g.state().phase,'question');
  return [h,...guests];
}
function solve(p){for(let k=0;k<12;k++)p.ltap(k)}
(async()=>{
  {
    const [h,a,b]=await launch('link',3);
    solve(h);await run(400);
    assert.match(h.html(),/Who needs your help/);
    assert.equal(h.watch().length,2);
    h.lchoose(a.seat());assert.match(h.html(),/Watching Alex/);
    a.quit();await run(400);
    assert.equal(a.mode(),'home');assert.equal(h.watch().length,1);
    assert.doesNotMatch(h.html(),/Alex/);assert.match(h.html(),/Blair/);
    h.lchoose(b.seat());
    for(const k of [0,1,2])b.ltap(k);
    await run(300);
    const pr=h.state().cur.pr[b.seat()];
    assert.equal(pr.sel.length,3);
    h.lsuggest(3,b.seat(),pr.rev);await run(300);
    assert.match(b.html(),/Suggested by Host/);
    b.ltap(3);await run(300);
    assert.match(h.html(),/Your suggestion helped Blair/);
    solve(b);await run(300);
    assert.equal(h.state().phase,'reveal');
    assert.equal(h.state().players.length,2);
    assert.match(h.html(),/Your suggestion helped Blair/);
  }
  {
    const [h,a]=await launch('link');
    a.lclue();a.ltap(4);a.ltap(1);await run(300);
    const pid=a.seat();
    a.close();await run(500);
    assert.equal(h.state().players.length,2);
    const back=phone('Alex',a.store);back.resume();await run(2400);
    assert.equal(back.seat(),pid);assert.equal(back.lk().spent,30);
    assert.deepEqual([...back.lk().sel],[1]);assert.equal(h.state().players.length,2);
    back.quit();await run(300);
    solve(h);await run(400);
    assert.equal(h.state().phase,'reveal');assert.equal(h.watch().length,0);
    h.advance();await run(4100);assert.equal(h.state().players.length,1);
  }
  {
    const [h,a,b]=await launch('color',3);
    const g=h.state(),ap=a.seat(),bp=b.seat();
    assert.equal(g.cur.ver,3);
    const curse={kind:'curse',k:++g.cur.u};
    g.cur.schedule={};
    g.cur.bd._=Array.from({length:16},(_,i)=>i===6?curse:{t:i,k:++g.cur.u});
    g.cur.pats=[[0,1,2,3,4],[7,8,9,10,11],[6,4,3,2,1]];
    h.publish();await run(300);
    assert.match(a.html(),/Cursed, matches/);
    a.tap(curse.k);await run(200);
    assert.doesNotMatch(a.html(),/cclaimbadge/);
    for(const p of [h,b])assert.match(p.html(),/Alex claimed/);
    assert.equal(g.cur.pr[ap].i,1);assert.equal(g.cur.bd._[6].kind,'curse');
    await run(450);
    const bait=g.cur.bd._[6];
    assert.equal(bait.kind,'wild');
    assert.match(a.html(),/Your trap, locked/);
    for(const p of [b,h]){
      assert.match(p.html(),/Wild, matches your next rune/);
      assert.doesNotMatch(p.html(),/cward|Your trap|planted/);
    }
    a.tap(bait.k);b.forge();await run(350);
    assert.equal(g.cur.pr[ap].i,1);assert.equal(g.cur.bd._[6].k,bait.k);
    b.tap(bait.k);await run(80);h.tap(bait.k);await run(220);
    assert.equal(g.cur.pr[bp].i,1);assert.equal(g.cur.pr[bp].pen,0);
    assert.equal(g.cur.pr[h.seat()].i,1);assert.equal(g.cur.pr[h.seat()].pen,0);
    assert.deepEqual([...g.cur.pats[0]],[0,1,2,3,4]);
    assert.equal(g.cur.pats[2][0],6);assert.notEqual(g.cur.pats[2][1],4);
    assert.match(b.html(),/Alex hexed you!/);
    assert.match(a.html(),/You hexed Blair!/);
    assert.deepEqual([...b.state().cur.pats[2]],[...g.cur.pats[2]]);
    await run(2400);
    assert.ok(!g.cur.bd._.some(c=>c.kind));
    assert.doesNotMatch(b.html(),/hexed you!/);
  }
  {
    const [h,a]=await launch('color',2,{},true);
    for(const phone of [h,a]){
      const {cur}=phone.state();
      assert.equal(cur.ver,2);
      assert.ok(cur.bd._.every(c=>Number.isInteger(c.t)));
      assert.equal(cur.schedule?._,undefined);
    }
    const g=h.state(),target=g.cur.pats[1][0];
    a.tap(g.cur.bd._.find(c=>c.t===target).k);await run(500);
    assert.equal(g.cur.pr[a.seat()].i,1);
  }
  // A player who quits cannot hex the opponent. And the planter
  // should never be left alone with a locked stone on their board.
  for(const who of ['guest','host']){
    const [h,a]=await launch('color',2);
    const g=h.state(),curse={kind:'curse',k:++g.cur.u};
    g.cur.schedule={};
    g.cur.bd._=Array.from({length:16},(_,i)=>i===5?curse:{t:i,k:++g.cur.u});
    h.publish();await run(300);
    (who==='guest'?a:h).tap(curse.k);await run(600);
    const bait=g.cur.bd._[5];assert.ok(bait.owners);
    a.quit();await run(500);
    const tile=g.cur.bd._[5];
    assert.equal(g.players.length,1);assert.equal(tile.owners,undefined);
    if(who==='guest'){
      assert.equal(tile.kind,'wild');assert.equal(tile.k,bait.k);
      const pat=[...g.cur.pats[0]];
      h.tap(tile.k);assert.equal(g.cur.pr[h.seat()].i,1);
      assert.deepEqual([...g.cur.pats[0]],pat);
    }else assert.ok(Number.isInteger(tile.t)&&tile.k!==bait.k);
  }
  {
    const [h,a,b]=await launch('color',3);
    const g=h.state(),id=a.seat();
    g.cur.pats=[[0,1,2,3,4],[5,6,7,8,9],[2,3,4,5,6]];
    a.quit();await run(500);
    assert.equal(g.cur.pr[id],undefined);assert.deepEqual([...h.targets()],[0,2]);
    assert.equal((h.html().match(/class="crival[ "]/g)||[]).length,1);
    assert.equal(b.state().cur.pats[1][0],2);
  }
  {
    const [h,a,b]=await launch('trivia',3);
    h.answerNow();a.quit();b.quit();await run(500);
    assert.equal(h.state().players.length,1);assert.equal(h.state().phase,'reveal');
  }
  {
    const [h,a]=await launch('word');
    h.answerNow();await run(500);assert.equal(h.active(),a.seat());
    const word=h.state().cur.w;
    a.useClue();await run(5000);assert.equal(h.state().clue,true);
    a.quit();await run(450);
    assert.equal(h.active(),h.seat());assert.equal(h.state().cur.w,word);assert.equal(h.state().clue,true);
    assert.ok(t-h.start()<500);assert.equal(h.state().part,1);
    await run(26000);assert.equal(h.state().phase,'question');
    await run(4200);assert.equal(h.state().phase,'reveal');
    h.advance();await run(3100);assert.equal(h.active(),h.seat());
  }
  {
    const [h,a,b]=await launch('word',3,{rounds:1,per:3,wd:4});
    const g=h.state(),key=h.bestKey(g);
    assert.equal(new Set([1,2,3,4].map(wd=>h.bestKey({...g,set:{...g.set,wd}}))).size,4);
    h.answerNow();await run(500);h.expire();await run(350);
    h.advance();await run(3000);assert.equal(h.active(),a.seat());
    a.answerNow();await run(450);assert.equal(h.active(),b.seat());
    const score=h.team(),start=h.start();
    assert.ok(g.players[1].score>0);
    a.quit();await run(350);
    assert.equal(h.active(),b.seat());assert.equal(h.start(),start);
    assert.equal(h.bestKey(g),key);assert.equal(h.team(),score);
    h.expire();await run(450);h.advance();await run(3100);
    assert.equal(h.active(),b.seat());
    h.expire();await run(450);h.expire();await run(450);h.advance();await run(450);
    const result=h.night().history[0];
    assert.equal(result.wd,4);assert.equal(result.players.length,3);
    assert.equal(result.teamPct,Math.round(score/6000*100));
    assert.match(h.html(),/Expert/);
  }
  {
    const [h,a,b]=await launch('word',3);
    h.answerNow();await run(500);assert.equal(h.active(),a.seat());
    a.quit();await run(500);
    assert.equal(h.active(),b.seat());assert.equal(b.active(),b.seat());
    await run(31000);assert.equal(h.state().phase,'reveal');
    h.quit();await run(500);
    assert.equal(h.state().phase,'lobby');assert.equal(b.state().phase,'lobby');
    assert.equal(h.night().history.length,0);
  }
  {
    const [h,a]=await launch('word');
    h.quit();await run(400);
    a.guestSend({wordCount:197});await run(400);
    h.begin('word',{wd:1,rounds:5,per:10});
    assert.equal(h.state().phase,'lobby');assert.match(h.html(),/older word list/);
    h.begin('word',{wd:1,rounds:1,per:3});await run(3000);
    assert.equal(h.state().set.wordCount,197);assert.ok(a.state().cur.w<197);
  }
  {
    const [h,a,b]=await launch('link',3);
    const id=a.seat();
    solve(a);await run(1000);solve(h);solve(b);await run(500);
    assert.equal(h.roundWinner(h.state(),0).pid,id);
    h.advance();await run(4200);a.quit();await run(400);
    assert.equal(h.roundWinner(h.state(),0).pid,id);
  }
  console.log('PASS multiplayer exits, simultaneous departures, reconnect, spectator assists, shared Wilds, private trap markers, shuffles, rune targets, Wordplay turns, timers and results');
})().catch(e=>{console.error(e);process.exitCode=1});
