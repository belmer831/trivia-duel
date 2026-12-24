// Run with node tools/test-link-rotation.cjs. Exercise the game's actual host and solo picker.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const game = read('index.html');
const picker = game.slice(game.indexOf('const LLEVELS='),game.indexOf('const lgroup='));
function room(level,counts,seen=[]) {
  const players = ['host',...counts.map((_,i)=>'guest'+i)].map(pid=>({pid}));
  const peers = counts.map((linkCount,i)=>({presence:{pid:players[i+1].pid,linkCount}}));
  const ls = {get:()=>seen,set:()=>{}};
  return new Function('G','mode','PID','nroom','ls','crnd','cmix',
    read('links.js')+'\n'+picker+'\nreturn {lpick,LINKS,LINK_ACTIVE};')(
      {set:{lv:level}},counts.length?'host':'solo','host',{peers:()=>peers},
      ls,n=>Math.floor(Math.random()*n),a=>a);
}
const latest=room(1,[]).LINKS.length;
for (const level of [1,2,3,4]) {
  for (const counts of [[],[latest,latest],[latest,179],[159,latest],[latest,undefined]]) {
    const {lpick,LINKS,LINK_ACTIVE}=room(level,counts);
    const limit=Math.min(LINKS.length,...counts.map(c=>c??96));
    const pool=LINK_ACTIVE.filter(i=>i<limit&&LINKS[i].d===level);
    assert.ok(pool.length);
    const players=['host',...counts.map((_,i)=>'guest'+i)].map(pid=>({pid}));
    const dealt=pool.map(()=>lpick(players).b);
    assert.deepEqual(dealt.sort((a,b)=>a-b),pool);
    assert.ok(pool.includes(lpick(players).b));
    if(limit===LINKS.length){
      const old=pool.filter(i=>i<159);
      const returning=room(level,counts,old);
      const fresh=pool.filter(i=>i>=159);
      assert.deepEqual(fresh.map(()=>returning.lpick(players).b).sort((a,b)=>a-b),fresh);
    }
  }
}
console.log('PASS all difficulty pools, no repeats before reset, returning players and mixed-version rooms');
