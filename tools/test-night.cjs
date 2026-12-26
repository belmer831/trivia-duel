// Run with Node + Playwright from repo root. Isolated browser contexts and in-memory MQTT delivery.
// All room traffic goes through the production net.js handlers. No external calls or live players.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const errors=[],pages=[];
const btn=(p,a)=>p.locator('[data-a="'+a+'"]').first();
const click=(p,a)=>btn(p,a).click();
const pick=(p,g)=>p.locator('[data-game="'+g+'"]').click();
const visible=(p,s)=>p.locator(s).first().waitFor({state:"visible"});
const shot=async(p,id)=>{if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+id+'.png',fullPage:true})};
async function phone(browser,name,width=390,height=844){
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
 const p=await ctx.newPage();pages.push(p);p.setDefaultTimeout(6500);
 p.on('pageerror',e=>{console.error(name,e.stack);errors.push(e.message)});
 await p.exposeFunction('broadcast',(t,m)=>{for(const q of pages)if(q!==p&&!q.isClosed())q.evaluate(([t,m])=>window.receive?.(t,m),[t,m]).catch(()=>{})});
 await p.route('**/*',async r=>{
   const u=new URL(r.request().url());
   if(u.origin!=='http://test.local')return r.abort();
   const k=u.pathname.slice(1)||'index.html';
   if(k==='mqtt.min.js')return r.fulfill({contentType:'text/javascript',body:`
    window.TD_BROKERS=["local"];window.mqtt={connect(){
      const events={};let topic;const c={connected:true,on(n,fn){events[n]=fn},subscribe(t){topic=t},
        publish(t,m){if(c.connected)broadcast(t,m)},end(){c.connected=false}};
      window.receive=(t,m)=>{if(topic===t&&c.connected)events.message(t,m)};
      setTimeout(()=>events.connect(),10);return c;
    }};`});
   if(k==='peerjs.min.js')return r.fulfill({contentType:'text/javascript',body:''});
   if(!fs.existsSync(k))return r.abort();
   if(k==='index.html'){
     const html=fs.readFileSync(k,'utf8').replace('let updWaiting=false;',`window.probe={state:()=>({mode,night,G:V(),PID,panel}),expire,advance,toQuestion,ltap,ctap,answer,playAgain,lclue,runeFixture:(pats,types)=>{G.cur.pats=pats;G.cur.schedule={};G.cur.bd._=types.map(t=>typeof t==="string"?{kind:t,k:++G.cur.u}:{t,k:++G.cur.u});publish();render();return G.cur.bd._},board:()=>LK,remaining:ms=>{t0=now()+ms+LK.spent*1000-V().set.t*1000;paintTimer()}};let updWaiting=false;`);
     return r.fulfill({contentType:'text/html',body:html});
   }
   return r.fulfill({path:path.resolve(k)});
 });
 await p.addInitScript(()=>{localStorage.setItem('td.music','false');localStorage.setItem('td.sfx','false');window.AudioContext=window.webkitAudioContext=undefined});
 await p.goto('http://test.local/');await p.fill('#nm',name);return p;
}
const state=p=>p.evaluate(()=>probe.state());
async function join(p,code){await p.fill('#cd',code);await click(p,'join')}
async function seats(p,n){await p.waitForFunction(n=>document.querySelectorAll('.n-people>div').length===n,n)}
async function phase(p,value){await p.waitForFunction(x=>probe.state().G?.phase===x,value)}
async function start(h,game){
 await pick(h,game);await visible(h,'[data-a="start"]');
 if(game==='link')await h.locator('label:has(input[data-f=lr][value="1"])').click();
 else {await h.selectOption('#rounds','1');await h.selectOption('#per','3')}
 await shot(h,game+'-setup');await click(h,'start');await phase(h,'spin');
}
async function question(h){await h.evaluate(()=>probe.toQuestion());await phase(h,'question');await wait(380)}
async function finish(h){
 for(let j=0;j<16;j++){
   const s=(await state(h)).G;
   if(s.phase==="over")return;
   if(s.phase==="spin")await question(h);
   else if(s.phase==="question")await h.evaluate(()=>probe.expire());
   else await h.evaluate(()=>probe.advance());
   await wait(170);
 }
 throw Error('no finish');
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
 try{
 if(process.argv.includes('--rune-social')){
   const h=await phone(browser,'Host'),a=await phone(browser,'Alex',375,667),b=await phone(browser,'Blair',320,568);
   await click(h,'host');await visible(h,'.n-code');
   const code=await h.locator('.n-code strong').innerText();await join(a,code);await seats(h,2);await join(b,code);await seats(h,3);
   await start(h,'color');await question(h);await visible(a,'.cboard');await visible(b,'.cboard');
   const apid=(await state(a)).PID,bpid=(await state(b)).PID,hpid=(await state(h)).PID;
   const pats=[[0,2,3,4,5],[0,1,6,7,8],[1,2,8,9,10]];
   const types=[0,1,1,6,7,8,"curse",10,11,12,13,14,15,6,7,8];
   const fixture=await h.evaluate(([pats,types])=>probe.runeFixture(pats,types),[pats,types]);
   const k=fixture[0].k;
   await a.waitForFunction(k=>!!document.querySelector('.cboard [data-k="'+k+'"]'),k);
   await Promise.all([h.evaluate(k=>probe.ctap(probe.state().PID,k),k),a.evaluate(k=>probe.ctap(probe.state().PID,k),k)]);
   await h.waitForFunction(([h,a])=>probe.state().G.cur.pr[h].i===1&&probe.state().G.cur.pr[a].i===1,[hpid,apid]);
   const claims=await h.locator('.cclaimbadge').evaluateAll(marks=>marks.map(m=>m.title));
   assert.deepEqual(claims,['Alex claimed ember Fehu']);await shot(h,'rune-claims');
   await a.locator('.ccurse').tap();
   await visible(a,'.cboard .cward');await visible(b,'.cboard .cwild');
   assert.ok(await a.locator('.cwild').isDisabled());
   assert.equal(await b.locator('.cboard .cward').count(),0);
   await shot(a,'rune-trap');await shot(b,'rune-wild');
   await b.locator('.cboard .cwild').tap();
   await visible(b,'.chexnotice');
   await h.waitForFunction(([a,b])=>probe.state().G.cur.pr[a].i===2&&probe.state().G.cur.pr[b].i===1,[apid,bpid]);
   const cur=(await state(h)).G.cur;
   assert.equal(cur.pats[2][0],1);assert.notEqual(cur.pats[2][1],2);
   assert.equal(cur.pr[bpid].pen,0);
   await shot(b,'rune-shuffle');
   await wait(450);
   const refreshed=await h.evaluate(([pats,types])=>probe.runeFixture(pats,types.slice(1).concat(5).map(t=>t==="curse"?7:t)),[cur.pats,types]);
   await h.locator('#forge-'+hpid).tap();
   const after=(await state(h)).G.cur.bd._;
   assert.equal(after.filter(c=>!refreshed.some(old=>old.k===c.k)).length,2);
   assert.equal(after.filter((c,i)=>c.k!==refreshed[i].k).length,2);
   refreshed.forEach((c,i)=>{if([2,6,cur.pats[2][1]].includes(c.t))assert.deepEqual(after[i],c)});
   assert.equal((await state(h)).G.cur.pr[hpid].pen,0);
   assert.deepEqual(errors,[]);console.log('Rune race shared claims, live trays, hidden curse, Wild pickup, reshuffle and protected host reforge OK');
   return;
 }
 if(process.argv.includes('--skip')){
   const h=await phone(browser,'Host'),a=await phone(browser,'Alex'),b=await phone(browser,'Blair');
   await click(h,'host');await visible(h,'.n-code');
   const code=await h.locator('.n-code strong').innerText();await join(a,code);await seats(h,2);await join(b,code);await seats(h,3);
   await start(h,'link');await question(h);await visible(a,'.lgrid');await visible(b,'.lgrid');
   await h.click('#tset');await visible(h,'#lskip');await a.click('#tset');assert.equal(await a.locator('#lskip').isVisible(),false);await a.click('#tset');
   await a.evaluate(()=>{for(let k=0;k<4;k++)probe.ltap(k)});
   await h.click('#lskip');await visible(h,'[data-a="skip-puzzle"]');
   await click(h,'dismiss');assert.equal((await state(h)).G.phase,'question');
   await h.click('#tset');await h.click('#lskip');await click(h,'skip-puzzle');await phase(a,'reveal');await phase(b,'reveal');
   assert.equal(await a.locator('h2').innerText(),'Board skipped');
   assert.deepEqual((await state(h)).G.players.map(p=>p.a.p),[0,0,0]);
   await finish(h);await click(h,'again');await question(h);await visible(a,'.lgrid');
   await a.evaluate(()=>{for(let k=0;k<12;k++)probe.ltap(k)});
   await h.waitForFunction(()=>probe.state().G.players[1].a?.c===0);
   await b.evaluate(()=>{for(let k=0;k<4;k++)probe.ltap(k)});
   await h.click('#tset');await h.click('#lskip');await click(h,'skip-puzzle');await phase(b,'reveal');
   const scores=(await state(h)).G.players.map(p=>p.a.p);assert.equal(scores[0],0);assert.ok(scores[1]>=1000);assert.equal(scores[2],0);
   assert.equal(await b.locator('.lwaiting').innerText(),'Host skipped this board. Unfinished players score 0.');
   assert.deepEqual(errors,[]);console.log('Host skip confirmation, guest restriction, all-zero and solved-player preservation OK');
   return;
 }
 if(process.argv.includes('--watch')){
   const h=await phone(browser,'Host'),a=await phone(browser,'Alex',375,667),b=await phone(browser,'Blair',320,568);
   await click(h,'host');await visible(h,'.n-code');
   const code=await h.locator('.n-code strong').innerText();
   await join(a,code);await seats(h,2);await join(b,code);await seats(h,3);
   await start(h,'link');await question(h);await visible(a,'.lgrid');await visible(b,'.lgrid');
   const apid=(await state(a)).PID,bpid=(await state(b)).PID,hpid=(await state(h)).PID;
   const tile=(p,k)=>p.locator('.lt[data-k="'+k+'"]');
   const watch=(p,pid)=>p.locator('.lwatchpick[data-p="'+pid+'"]');
   const suggest=(p,k)=>p.locator('[data-a="lsuggest"][data-k="'+k+'"]');
   const ids=(p,cls='')=>p.locator('.lt'+cls).evaluateAll(ts=>ts.map(t=>+t.dataset.k));
   const solve=p=>p.evaluate(()=>{for(let k=0;k<12;k++)probe.ltap(k)});
   assert.equal(await h.locator('.lwatchpick').count(),0);
   await tile(a,4).tap();await tile(a,5).tap();
   await solve(h);await visible(h,'.lfinished');
   assert.equal(await h.locator('.lfinished .lwatchpick').count(),2);
   await shot(h,'link-finished');await watch(h,apid).click();
   await h.waitForFunction(()=>document.querySelectorAll('.lwatch .lt.on').length===2);
   assert.deepEqual(await ids(h,'.on'),await ids(a,'.on'));
   await click(a,'lshuffle');await h.waitForFunction(o=>JSON.stringify([...document.querySelectorAll('.lwatch .lt')].map(t=>+t.dataset.k))===JSON.stringify(o),await ids(a));
   await suggest(h,6).tap();await visible(a,'.lt[data-k="6"] .lhelpchip');
   assert.equal(await b.locator('.lhelpchip').count(),0);assert.deepEqual((await a.evaluate(()=>probe.board())).sel,[4,5]);
   await shot(a,'link-suggested');await shot(h,'link-watching');
   await tile(a,6).tap();await h.waitForFunction(()=>document.querySelectorAll('.lwatch .lt.on').length===3);
   assert.equal(await a.locator('.lhelpchip').count(),0);
   await suggest(h,7).tap();await visible(a,'.lt[data-k="7"] .lhelpchip');
   await watch(h,bpid).click();await a.waitForFunction(()=>!document.querySelector('.lhelpchip'));
   await tile(b,0).tap();await h.waitForFunction(()=>document.querySelector('.lwatch .lt.on[data-k="0"]'));
   await suggest(h,1).tap();await visible(b,'.lt[data-k="1"] .lhelpchip');
   await click(a,'lclear');await solve(a);await watch(a,bpid).click();
   await suggest(a,2).tap();await visible(b,'.lt[data-k="2"] .lhelpchip');
   await tile(b,1).tap();await b.waitForFunction(()=>!document.querySelector('.lhelpchip'));
   await suggest(a,2).tap();await visible(b,'.lt[data-k="2"] .lhelpchip');
   await suggest(a,2).tap();await b.waitForFunction(()=>!document.querySelector('.lt[data-k="2"] .lhelpchip'));
   await tile(b,2).tap();await tile(b,3).tap();await h.waitForFunction(()=>document.querySelector('.lwatch .lband'));
   assert.equal(await h.locator('.lwatch .lt').count(),12);
   await visible(h,'.lwatch .lassist');
   await solve(b);await phase(h,'reveal');await phase(a,'reveal');
   assert.equal(await h.locator('.lwatch').count(),0);
   await finish(h);await click(h,'again');await question(h);await visible(a,'.lgrid');
   assert.equal(await h.locator('.lhelpchip,.lwatchpick').count(),0);
   assert.deepEqual(errors,[]);console.log('Link Four host/guest watch, live selection/shuffle, targeted suggestions, switching, clearing, scoring and board reset OK');
   return;
 }
 if(process.argv.includes('--history')){
   const p=await phone(browser,'Player',375,667);
   await click(p,'solo-setup');await pick(p,'link');await click(p,'solo-start');await question(p);
   const tile=k=>p.locator('[data-k="'+k+'"].lt');
   const tap=async(...ids)=>{for(const k of ids)await tile(k).tap()};
   const clue=p.locator('#lclue');
   const rects=()=>p.locator('.lt').evaluateAll(tiles=>tiles.map(tile=>{
     const {x,y,width,height}=tile.getBoundingClientRect();
     return [x,y,width,height];
   }));
   const checkTip=async()=>{
     const {spent}=await local(),before=await rects();
     await clue.tap();
     assert.deepEqual(await rects(),before);
     assert.equal(await p.locator('.lclueprompt').innerText(),'Select a word to reveal its category');
     assert.deepEqual((await local()).sel,[]);
     assert.equal((await local()).spent,spent);
     await clue.tap();assert.equal((await local()).clueMode,false);assert.deepEqual(await rects(),before);
   };
   const tip=p.locator('#lclue-tip');
   const checkBubble=async(k,before)=>{
     await visible(p,'#lclue-tip');
     assert.deepEqual(await rects(),before);
     const word=await tile(k).boundingBox(),box=await tip.boundingBox();
     assert.ok(box.x>=7&&box.x+box.width<=p.viewportSize().width-7);
     assert.ok(box.y+box.height<word.y||box.y>word.y+word.height);
     assert.ok(await tip.evaluate(el=>getComputedStyle(el).pointerEvents==='none'&&el.scrollWidth<=el.clientWidth));
     assert.equal(await p.locator('dialog[open]').count(),0);
   };
   const buy=async k=>{
     const before=await rects();await clue.tap();assert.deepEqual(await rects(),before);
     await tap(k);await checkBubble(k,before);
   };
   const marks=cls=>p.locator('.lt.'+cls).evaluateAll(nodes=>nodes.map(n=>+n.dataset.k).sort((a,b)=>a-b));
   const local=()=>p.evaluate(()=>probe.board());
   const miss=async(...ids)=>{await tap(...ids);await p.waitForFunction(()=>!document.querySelector('.lmsg.lock'))};
   assert.ok(await clue.isEnabled());
   // Oslo, Cairo, Seoul, Chile and Oslo, Cairo, Lima, Nile in the five-board trial.
   await miss(0,1,2,6);await miss(0,1,3,14);await miss(0,5,9,15);
   assert.deepEqual(await marks('prior'),[]);
   const board=await rects();
   await tap(0);assert.deepEqual(await rects(),board);assert.deepEqual(await marks('prior'),[1,2,3,5,6,9,14,15]);
   await tap(1);await checkTip();await tap(0,1);assert.deepEqual(await rects(),board);assert.deepEqual(await marks('prior'),[2,3,6,14]);
   assert.equal(await p.locator('.lsets span').count(),2);await shot(p,'pairs');
   await click(p,'lshuffle');assert.deepEqual(await marks('prior'),[2,3,6,14]);
   await tap(2);assert.deepEqual(await marks('repeat'),[6]);await shot(p,'exact');
   await checkTip();await tap(0,1,2);assert.deepEqual(await rects(),board);
   await tile(6).dispatchEvent('pointerdown',{button:0});assert.deepEqual((await local()).sel,[0,1,2]);assert.equal((await local()).x,3);
   await click(p,'lclear');await tap(6,2,1);assert.deepEqual(await marks('repeat'),[0]);
   await tile(0).dispatchEvent('pointerdown',{button:0});assert.deepEqual((await local()).sel,[6,2,1]);await click(p,'lclear');
   await tap(0,1,2,3);await tap(6);assert.deepEqual(await marks('prior'),[]);
   await click(p,'lhistory');assert.equal(await p.locator('#lhistory li').count(),3);
   assert.equal(await p.locator('#lhistory li small').getByText('Three fit').count(),2);
   await p.locator('#lhistory button').click();
   await buy(6);assert.equal((await local()).spent,30);
   const category=await p.evaluate(()=>LINKS[probe.state().G.cur.b].g[1][0]);
   assert.equal(await tip.innerText(),category);
   await shot(p,'clue');assert.ok(await tile(6).locator('.lhmark').isVisible());
   await tip.waitFor({state:'hidden'});
   const stable=await rects();
   await tap(6);await checkBubble(6,stable);assert.equal(await tip.innerText(),category);
   assert.deepEqual((await local()).sel,[6]);assert.equal((await local()).spent,30);
   await tap(6);await checkBubble(6,stable);assert.deepEqual((await local()).sel,[]);
   await tap(5);assert.equal(await tip.isVisible(),false);
   await buy(4);assert.equal((await local()).spent,60);
   await buy(8);assert.equal((await local()).spent,90);
   await p.evaluate(()=>probe.remaining(30000));assert.ok(await clue.isEnabled());
   await buy(12);assert.equal((await local()).spent,90);
   assert.equal(await tip.innerText(),'Not enough time');
   await click(p,'lclear');await tap(4,5,6,7,8,9,10,11);await phase(p,'reveal');
   assert.equal((await state(p)).G.players[0].a.c,0);
   await p.evaluate(()=>probe.advance());await phase(p,'spin');await question(p);
   const fresh=await local();assert.equal(fresh.spent,0);assert.equal(fresh.tried.length,0);assert.equal(fresh.hints.length,0);
   assert.deepEqual(errors,[]);console.log('History, exact repeats, solved rows, category costs and board reset OK');return;
 }
 if(process.argv.includes('--capacity')){
 const h=await phone(browser,'Brent',375,667);
 await click(h,'host');await visible(h,'.n-code');
 const code=await h.locator('.n-code strong').innerText();
 const group=[h];
 for(const name of ['Kevin','Keira','Keira','ChristopherJones','AlexandraJones12']){
   let p=await phone(browser,name,320,568);group.push(p);await join(p,code);await seats(p,group.length);
 }
 const last=group.at(-1);await shot(last,'sixhub');
 const extra=await phone(browser,'New');await join(extra,code);await extra.getByText('Room full').waitFor();
 assert.equal((await state(h)).G.players.length,6);
 const before=(await state(h)).G.players;
 console.log('Full room OK');
 await pick(h,'word');await click(h,'change');await seats(h,6);
 for(const game of ['link','trivia','word','color']){
   await start(h,game);await phase(last,'spin');await question(h);await phase(last,'question');
   await shot(last,'six-'+game);
   const sizes=await last.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]);
   assert.equal(sizes[0],320);
   console.log(game,sizes);
   if(game==='link'){
     await last.evaluate(()=>{[0,1,2,6].forEach(probe.ltap)});
     await last.waitForFunction(()=>!document.querySelector('.lmsg.lock'));
     await last.locator('#lclue').tap();await last.locator('.lt[data-k="0"]').tap();
     await visible(last,'#lclue-tip');const label=await last.locator('#lclue-tip').innerText();
     await last.reload();await click(last,'resume');await phase(last,'question');
     await last.locator('.lt[data-k="0"]').tap();await visible(last,'#lclue-tip');
     assert.equal(await last.locator('#lclue-tip').innerText(),label);
     assert.equal(await last.locator('.prior').count(),3);
     assert.equal(await last.evaluate(()=>probe.board().spent),30);
     assert.equal(await h.evaluate(()=>probe.board().spent),0);
     assert.equal(await h.locator('.lhmark,.prior').count(),0);
     assert.equal(await h.evaluate(()=>probe.board().tried.length),0);
     assert.ok(!JSON.stringify((await state(h)).G).includes('"hints"'));
   }
   if(game==='color'){
     await h.evaluate(()=>{const s=probe.state().G;for(const p of s.players)probe.answer(p.pid,0,1000+s.players.indexOf(p)*100)});
     await phase(last,'reveal');await shot(last,'six-color-reveal');
     assert.deepEqual(await h.locator('.place').allTextContents(),['1st','2nd','3rd','4th','5th','6th']);
   }
   await finish(h);await phase(last,'over');await shot(last,'six-'+game+'-over');
   await click(h,'change');await seats(h,6);await seats(last,6)
 }
 await group[1].click('#tset');await group[1].click('#manageRoom');await click(group[1],'leave');await seats(extra,6);
 assert.equal((await state(h)).G.players.length,6);
 const after=(await state(h)).G.players;for(const p of after){const old=before.find(q=>q.pid===p.pid);if(old)assert.equal(old.tone,p.tone)}
 await click(group[1],'profiles');await group[1].fill('#newName','Owen');await click(group[1],'new-profile');await click(group[1],'board');assert.equal(await group[1].locator('.n-totals>div').first().innerText(),'0\nWins');
 assert.deepEqual(errors,[]);console.log('6 seats, clue continuity, queue, stable colors, separate profiles OK')

 return;
 }
 const h=await phone(browser,'Brent'),a=await phone(browser,'Keira',375,667),b=await phone(browser,'Kevin',320,568);
 await click(h,'host');await visible(h,'.n-code');
 const code=await h.locator('.n-code strong').innerText();
 await join(a,code);await seats(h,2);await join(b,code);await seats(h,3);await seats(b,3);
 await shot(h,'hub');await shot(b,'small-hub');
 console.log('room joined');
 const roster=(await state(h)).G.players.map(p=>p.mark);
 assert.equal(new Set(roster).size,3);
 await start(h,'trivia');await phase(a,'spin');await question(h);
 await visible(a,'[data-a="ans"]');await shot(h,'trivia');
 await a.locator('[data-a=ans]').first().tap();await wait(350);
 assert.ok((await state(h)).G.players[1].a);
 await a.reload();await click(a,'resume');await phase(a,'question');await wait(350);
 assert.equal((await state(a)).G.players.length,3);assert.ok((await state(a)).G.players[1].a);
 await shot(a,'resumed');await h.locator('[data-a=ans]').first().tap();await b.locator('[data-a=ans]').first().tap();await phase(a,'reveal');await shot(a,'reveal');
 const late=await phone(browser,'Keira');await late.goto('http://test.local/#join='+code);await late.reload();
 assert.equal(await late.inputValue('#cd'),code);await click(late,'join');await late.getByText('Match in progress').waitFor();
 await finish(h);await phase(a,'over');await shot(h,'over');
 await click(a,'again');await wait(500);assert.equal((await state(h)).G.phase,'over');
 assert.equal((await state(h)).night.history.length,1);
 await click(h,'change');await seats(late,4);await seats(h,4);
 const joined=(await state(h)).G.players;
 assert.equal(joined[3].name,'Keira 2');assert.deepEqual(joined.slice(0,3).map(p=>p.mark),roster);
 await shot(h,'hub4');console.log('rejoin, rematch, duplicate name and late entry OK');
 await click(a,'tonight');await start(h,'link');await phase(a,'spin');await question(h);await visible(a,'.lgrid');
 await shot(b,'link-small');await shot(h,'link');
 for(const p of [h,a,b,late])await p.evaluate(()=>{for(let i=0;i<12;i++)probe.ltap(i)});
 await phase(h,'reveal');await finish(h);await phase(a,'over');
 await click(h,'again');await phase(b,'spin');await finish(h);await phase(a,'over');await click(h,'change');
 for(const g of ['word','color']){
   await start(h,g);await question(h);await phase(b,'question');await shot(b,g+'-small');await shot(h,g);
   if(g==='word'){
     await h.locator('[data-a=ans]').first().tap();await visible(a,'.pool');await shot(a,'roots');
   }
   await finish(h);await phase(b,'over');await shot(h,g+'-over');await click(h,'change');
 }
 await seats(h,4);console.log('four games OK');
 const hist=(await state(h)).night.history;assert.equal(hist.length,5);assert.equal(hist.filter(g=>g.ranked).length,3);
 const oldSeat=(await state(b)).PID;
 await b.click('#tset');await b.click('#manageRoom');await click(b,'leave');await seats(h,3);
 await join(b,code);await seats(b,4);await seats(h,4);assert.equal((await state(b)).PID,oldSeat);
 await click(h,'tonight');await shot(h,'tonight');await click(h,'dismiss');
 await h.click('#tset');await h.click('#manageRoom');await click(h,'hosts');await click(h,'pass');
 await a.waitForFunction(()=>probe.state().mode==='host');await seats(a,4);await seats(h,4);assert.equal((await state(a)).night.history.length,5);
 console.log('host transfer OK');
 await start(a,'trivia');await question(a);await phase(b,'question');
 await a.click('#tset');await a.click('#manageRoom');await click(a,'confirm-stop');await click(a,'change');
 await seats(b,4);await seats(a,4);assert.equal((await state(b)).night.history.length,5);
 await start(a,'link');await question(a);await phase(h,'question');
 await a.reload();await click(a,'resume');await seats(a,4);await seats(h,4);assert.equal((await state(a)).night.history.length,5);
 console.log('host recovery OK');
 await a.click('#tset');await a.click('#manageRoom');await click(a,'confirm-end');await click(a,'end');
 await visible(h,'.n-line');await click(h,'leave');await shot(h,'home');await click(h,'board');await shot(h,'records');
 assert.equal(await h.locator('.n-totals div').nth(1).innerText().then(s=>parseInt(s)),3);
 await click(h,'board-back');await click(h,'profiles');await h.fill('#newName','Owen');await click(h,'new-profile');
 await click(h,'local-setup');await pick(h,'trivia');
 await h.selectOption('#partner',{label:'Brent'});await h.selectOption('#rounds','1');await h.selectOption('#per','3');
 await click(h,'local-start');await question(h);await visible(h,'.pads');
 await h.evaluate(()=>{probe.answer('p1',0,1000);probe.answer('p2',1,1200)});
 await finish(h);
 const local=await h.evaluate(()=>JSON.parse(localStorage['td.profiles']).map(p=>[p.name,JSON.parse(localStorage['td.results.'+p.id])[0].result]));
 assert.deepEqual(local,[['Owen','Win'],['Brent','Loss']]);await click(h,'leave');
 await click(h,'solo-setup');await pick(h,'link');await click(h,'solo-start');await question(h);await visible(h,'.lgrid');
 assert.deepEqual(errors,[]);console.log('summary, records, one screen, solo OK');
 }catch(e){for(let p of pages.slice(0,4))console.log(await p.locator('body').innerText({timeout:500}).then(x=>x.slice(0,280)).catch(()=>''));throw e}
 finally{await browser.close()}
})();