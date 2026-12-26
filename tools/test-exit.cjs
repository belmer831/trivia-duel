// Verify the shared game's exit guard and real routing/confirmation code.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const guard=html.slice(html.indexOf('const matchActive='),html.indexOf('// ---- question picking ----'));
const route=html.slice(html.indexOf('function exitMatch(){'),html.indexOf('function leave(){'));
const sheet=html.slice(html.indexOf('function sheet(key){'),html.indexOf('function scores(final)'));
const make=new Function('mode','s','changing','night',`
  let action=null;
  const V=()=>s,toLobby=()=>action='hub',leave=()=>action='home';
  const btn=(a,label)=>'<button data-a="'+a+'">'+label+'</button>',nightBox=x=>x,errorLine=()=>'';
  ${guard}
  ${route}
  ${sheet}
  return {can:()=>canExitMatch(s),exit:()=>{exitMatch();return action},confirm:()=>sheet("confirm-exit")};
`);
for(const game of ['trivia','word','color','link']){
  for(const mode of ['solo','local','host','guest']){
    for(const phase of ['spin','question','reveal','round']){
      const run=make(mode,{phase,set:{game}},false,{});
      assert.equal(run.can(),true);
      assert.match(run.confirm(),/data-a="exit-match"/);
      assert.match(run.confirm(),/data-a="dismiss"/);
      assert.equal(run.exit(),mode==='host'?'hub':'home');
    }
    for(const phase of ['lobby','over']){
      const run=make(mode,{phase,set:{game}},false,{});
      assert.equal(run.can(),false);assert.equal(run.exit(),null);
    }
  }
}
for(const mode of ['home','solo-setup','local-setup'])assert.equal(make(mode,{phase:'question'},false,{}).can(),false);
assert.equal(make('guest',null,false,{}).can(),false);
assert.equal(make('host',{phase:'question'},true,{}).can(),false);
assert.equal(make('host',{phase:'question'},false,{ended:true}).can(),false);
assert.match(make('host',{phase:'question'},false,{}).confirm(),/Everyone returns/);
assert.match(make('guest',{phase:'question'},false,{}).confirm(),/Other players can keep playing/);
console.log('PASS global Exit guard, confirmation and routing for all four games and play modes');
