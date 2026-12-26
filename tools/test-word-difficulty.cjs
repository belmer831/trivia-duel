const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=n=>fs.readFileSync(path.join(__dirname,'..',n),'utf8');
const html=read('index.html');
const source=html.slice(html.indexOf('const RT='),html.indexOf('// a word question:'));
const make=new Function(`
${read('words.js')}
let G={set:{wd:2}},wused=new Set();
const ls={set:()=>{}};
${source}
return {G,wpool,wpick,wlevel,WBANK,WROOTS,WDIFFICULTY,wused};
`);
const e=make(),eligible=e.WBANK.filter(w=>e.WROOTS[w[0]]);
assert.equal(new Set(eligible.map(w=>w[0])).size,eligible.length);
assert.equal(Object.keys(e.WDIFFICULTY).length,eligible.length);
const counts=[];
for(let tier=1;tier<=4;tier++){
  e.G.set.wd=tier;const pool=e.wpool(e.G);counts.push(pool.length);
  assert.ok(pool.length>=30);
  const seen=new Set();
  for(let i=0;i<pool.length;i++){
    const q=e.wpick();assert.ok(pool.includes(q.w));assert.ok(!seen.has(q.w));seen.add(q.w);
    assert.ok(q.dp.length);
  }
  assert.ok(pool.includes(e.wpick().w));
}
assert.equal(counts.reduce((a,b)=>a+b,0),eligible.length);
assert.equal(e.wlevel({set:{}}),2);assert.equal(e.wlevel({set:{wd:99}}),2);
assert.match(html,/set\.wd=wlevel/);assert.match(html,/id="wd" data-f="wd"/);
console.log('PASS all '+eligible.length+' playable words assigned exactly once; strict tier selection, no repeats before exhaustion, default Medium:',counts);
