// Exercise the real Link Four engine without a browser or live room.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const html=read('index.html'),source=html.slice(html.indexOf('const isLink='),html.indexOf('function lscore('));
const players=['host','alex','blair'].map(pid=>({pid,name:pid,a:null}));
const G={gid:'game',n:1,phase:'question',set:{game:'link',t:180},players,cur:null};
const make=new Function('G','mode','PID','shared',`
let qKey='game:1:0',myAns=null,night={},hostLostAt=0,t0=0,timeoutT;
const V=()=>G,now=()=>1000,held=()=>false,isOnline=()=>true,ls={get:()=>[],set:()=>{}};
const nroom={peers:()=>[]},crnd=()=>0,cmix=a=>a.reverse();
const sfx=()=>{},render=()=>{},publish=()=>{},fresh=()=>false,guestSend=shared.send;
const answer=(pid,c,ms)=>{G.players.find(p=>p.pid===pid).a={c,ms}};
const lcount=(s,p)=>s.cur.pr[p.pid].f.length,esc=s=>s,badge=p=>p.name;
${read('links.js')}
${source}
return {lpick,lmine,lsync,ltap,lact,lwatchCan,lwatchTargets,lwatchTarget,lchoose,lsuggest,lhelpValid,lhelpReport,lreport,lhelpChip,finish:()=>{for(let k=0;k<12;k++)ltap(k)},setDone:()=>myAns={c:0,ms:1000}};
`);
const host=make(G,'host','host',{send:()=>{}});
G.cur=host.lpick(players);
const guest=(pid)=>make(G,'guest',pid,{send:patch=>{
  const p=players.find(p=>p.pid===pid);
  if(patch.lk)host.lreport(p,patch.lk);
  if(patch.ans)p.a=patch.ans;
  if(patch.lhelp)host.lhelpReport(p,patch.lhelp);
}});
const alex=guest('alex'),blair=guest('blair');
assert.equal(host.lwatchCan(G),false);
alex.ltap(4);alex.ltap(5);
assert.deepEqual(G.cur.pr.alex.sel,[4,5]);
alex.lact('lshuffle');assert.deepEqual(G.cur.pr.alex.o,alex.lmine(G).o);
host.finish();assert.equal(players[0].a.c,0);assert.equal(host.lwatchCan(G),true);
host.lchoose('alex');assert.equal(host.lwatchTarget(G).pid,'alex');
let rev=G.cur.pr.alex.rev;
host.lsuggest(6,'alex',rev);
assert.match(alex.lhelpChip(G,'alex',6),/Suggested by host/);
assert.equal(blair.lhelpChip(G,'blair',6),'');
assert.deepEqual(alex.lmine(G).sel,[4,5]);
alex.ltap(6);assert.equal(alex.lhelpChip(G,'alex',6),'');
host.lsuggest(7,'alex',rev);assert.equal(alex.lhelpChip(G,'alex',7),'');
host.lsuggest(7,'alex',G.cur.pr.alex.rev);assert.match(alex.lhelpChip(G,'alex',7),/host/);
host.lchoose('blair');assert.equal(alex.lhelpChip(G,'alex',7),'');
host.lsuggest(1,'blair',G.cur.pr.blair.rev);assert.match(blair.lhelpChip(G,'blair',1),/host/);
alex.lact('lclear');alex.finish();assert.equal(players[1].a.c,0);
alex.lchoose('blair');alex.lsuggest(2,'blair',G.cur.pr.blair.rev);
assert.match(blair.lhelpChip(G,'blair',2),/alex/);
alex.lsuggest(2,'blair',G.cur.pr.blair.rev);assert.equal(blair.lhelpChip(G,'blair',2),'');
const saved=JSON.stringify(G.cur.help);
host.lhelpReport(players[2],{g:G.gid,n:G.n,target:'alex',k:10,rev:G.cur.pr.alex.rev});
assert.equal(JSON.stringify(G.cur.help),saved);
assert.equal(G.cur.assists?.host,undefined); // Alex cleared the selection before solving.
blair.ltap(1);blair.ltap(0);blair.ltap(2);blair.ltap(3);
assert.deepEqual(G.cur.assists.host,{target:'blair',g:0});
assert.equal(G.cur.assists.alex,undefined); // Withdrawn suggestion.
blair.ltap(4);blair.ltap(5);blair.ltap(6);
alex.lsuggest(7,'blair',G.cur.pr.blair.rev);blair.ltap(7);
assert.deepEqual(G.cur.assists.alex,{target:'blair',g:1});
blair.finish();assert.equal(host.lwatchTarget(G),null);
G.phase='reveal';assert.equal(alex.lwatchCan(G),false);
console.log('PASS host and guest snapshots, selections, shuffle, solved-only help, targeting, switch, toggle, stale rejection and finished targets');
