// Exercise the actual rating picker and outbox without a browser or live submissions.
const assert = require("node:assert/strict");
const vm = require("node:vm");
const script = require("node:fs").readFileSync(require.resolve("../ratings.js"),"utf8");
const saved = new Map(), calls = [];
const storage = {
  get length(){return saved.size},
  key:i=>Array.from(saved.keys())[i],
  getItem:k=>saved.get(k)??null,
  setItem:(k,v)=>saved.set(k,v),
  removeItem:k=>saved.delete(k)
};
const tick = ()=>new Promise(resolve=>setImmediate(resolve));
let online = false;
function launch(){
  const window = {};
  const dialog = {dataset:{},setAttribute(){},showModal(){this.open=true},close(){this.open=false}};
  const document = {createElement:()=>dialog,body:{append(){}},addEventListener(){}};
  async function fetch(url,opts){
    assert.equal(opts.credentials,"omit");
    assert.equal(opts.referrerPolicy,"no-referrer");
    calls.push(JSON.parse(opts.body));
    if(!online)throw Error("offline");
    return {status:200,text:async()=>"recorded"};
  }
  vm.runInNewContext(script,{window,document,fetch,crypto:require("node:crypto").webcrypto,
    localStorage:storage,AbortController,setTimeout:()=>1,clearTimeout(){},addEventListener(){}});
  const key = "game.1.73.player";
  return {
    rate(rank){
      window.LinkRatings.open(key,73,()=>{});
      dialog.onclick({target:{closest:sel=>sel==="[data-rank]"?{dataset:{rank}}:null}});
      assert.equal(dialog.open,false);
    },
    label:()=>window.LinkRatings.button(key)
  };
}
(async()=>{
  let app=launch();
  app.rate(2);
  await tick();
  assert.match(app.label(),/Queued/);
  assert.deepEqual(Object.keys(calls[0]).sort(),["board","rating","revision","vote"]);
  assert.match(calls[0].vote,/^[a-f0-9]{32}$/);
  online=true;
  app=launch();
  await tick();
  assert.deepEqual(calls[0],calls[1]);
  assert.match(app.label(),/Okay · Saved/);
  app.rate(3);
  app.rate(4);
  await tick();
  assert.deepEqual(calls[3],{board:73,rating:4,revision:3,vote:calls[0].vote});
  assert.match(app.label(),/Excellent · Saved/);
  app.rate(4);
  assert.equal(calls.length,4);
  assert.equal(saved.size,1);
  console.log("PASS anonymous payload, offline recovery, edits in flight, repeat taps");
})().catch(error=>{console.error(error);process.exitCode=1});
