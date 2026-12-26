const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const html=read('index.html');
const source=html.slice(html.indexOf('const RT='),html.indexOf('// a word question:'));
const make=new Function(`
${read('words.js')}
let G={set:{wd:2}},wused=new Set();
const ls={set:()=>{}};
${source}
return {G,wpool,wpick,wlevel,WBANK,WROOTS,WDIFFICULTY,wused,wordDrawn,WGRADES};
`);
const e=make(),eligible=e.WBANK.filter(w=>e.WROOTS[w[0]]);
assert.equal(new Set(eligible.map(w=>w[0])).size,eligible.length);
assert.equal(Object.keys(e.WDIFFICULTY).length,eligible.length);
const rated=e.WGRADES.flatMap(([meaning,roots,words])=>{
  assert.ok([meaning,roots].every(n=>[1,2,3,4].includes(n)));
  return words.split(" ");
});
assert.equal(rated.length,new Set(rated).size);
for(const [word,...row] of eligible){
  const parts=e.WROOTS[word],answers=parts.filter(Array.isArray).flatMap(r=>r.slice(2));
  assert.equal(parts.map(r=>typeof r==="string"?r:r[0]).join(""),word);
  assert.equal(new Set(answers).size,answers.length,word);
  assert.equal(new Set(row.slice(0,4)).size,4,word);
}
for(const [word,tier] of Object.entries({telescope:1,muscle:3,tragedy:3,nightmare:3,gossip:4,photosynthesis:3,heliocentric:2,equilibrium:2}))
  assert.equal(e.WDIFFICULTY[word],tier);
const counts=[];
for(let tier=1;tier<=4;tier++){
  e.G.set.wd=tier;const pool=e.wpool(e.G);counts.push(pool.length);
  assert.ok(pool.length>=50);
  const seen=new Set();
  for(let i=0;i<pool.length;i++){
    const q=e.wpick();assert.ok(pool.includes(q.w));assert.ok(!seen.has(q.w));seen.add(q.w);
    assert.ok(q.dp.length);
  }
  e.wordDrawn.clear();
  assert.ok(pool.includes(e.wpick().w));
  // Start a maximum-length match with just three unseen words in this tier.
  e.wordDrawn.clear();e.wused.clear();
  for(const id of pool.slice(3))e.wused.add(id);
  const ids=Array.from({length:50},()=>e.wpick().w);
  assert.deepEqual(new Set(ids.slice(0,3)),new Set(pool.slice(0,3)));
  assert.equal(new Set(ids).size,50);
  assert.ok(ids.every(id=>pool.includes(id)));
  e.G.set.wordCount=197;
  assert.ok(e.wpool(e.G).length&&e.wpool(e.G).every(i=>i<197));
  delete e.G.set.wordCount;
}
assert.equal(counts.reduce((a,b)=>a+b,0),eligible.length);
assert.equal(e.wlevel({set:{}}),2);assert.equal(e.wlevel({set:{wd:99}}),2);
assert.match(html,/set\.wd=wlevel/);assert.match(html,/id="wd" data-f="wd"/);
console.log('PASS all '+eligible.length+' playable words assigned exactly once; strict tier selection, no repeats before exhaustion, default Medium:',counts);
