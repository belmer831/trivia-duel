// Checks links.js: node tools/check-links.js
// Every board needs 16 different words, tiles that fit on a phone, and exactly one way to fill its four groups.
const src=require("fs").readFileSync(require("path").join(__dirname,"../links.js"),"utf8");
const LINKS=new Function(src+";return LINKS")();
let bad=0;const fail=(i,m)=>{bad++;console.log(`Board ${i}: ${m}`)};
LINKS.forEach((b,i)=>{
  if(b.g.length!==4||b.g.some(g=>g.length!==5))return fail(i,"needs four groups of a name and four words");
  const words=b.g.flatMap(g=>g.slice(1)),low=words.map(w=>w.toLowerCase());
  if(new Set(low).size!==16)fail(i,"has a repeated word");
  for(const w of words)if(w.split(" ").some(t=>t.length>9))fail(i,`"${w}" is too long for a tile`);
  if(![1,2,3,4].includes(b.d))fail(i,"needs a difficulty d from 1 to 4");
  if(!b.n)fail(i,"has no note");
  for(const w in b.x)if(!words.includes(w)||b.x[w].some(g=>!(g>=0&&g<4)))fail(i,`bad decoy entry "${w}"`);
  if(!Object.keys(b.x).length)fail(i,"has no decoys");
  const fits=words.map((w,k)=>[k>>2,...(b.x[w]||[])]),room=[4,4,4,4];
  const count=k=>k===16?1:fits[k].reduce((n,g)=>{if(!room[g])return n;room[g]--;n+=count(k+1);room[g]++;return n},0);
  const n=count(0);if(n!==1)fail(i,`has ${n} solutions`);
});
console.log("Easy, Medium, Hard, Genius:",[1,2,3,4].map(d=>LINKS.filter(b=>b.d===d).length).join(", "));
console.log(`${LINKS.length} boards, ${bad} problem${bad===1?"":"s"}`);
process.exit(bad?1:0);
