// Checks links.js: node tools/check-links.js
// Every board needs 16 different words, tiles that fit on a phone, and one solution under the recorded overlaps.
const src=require("fs").readFileSync(require("path").join(__dirname,"../links.js"),"utf8");
const {LINKS,LINK_ACTIVE}=new Function(src+";return {LINKS,LINK_ACTIVE}")();
let bad=0;const fail=(i,m)=>{bad++;console.log(`Board ${i}: ${m}`)};
// The two longer words were also checked at 320px in the smallest tile font.
const replaced=new Set(),quartets=new Map(),active=new Set(LINK_ACTIVE),prompts=new Set(),trios=new Map();
LINKS.forEach((b,i)=>{
  if(b.g.length!==4||b.g.some(g=>g.length!==5))return fail(i,"needs four groups of a name and four words");
  if(b.replaces!==undefined){
    const old=b.replaces;
    if(!Number.isInteger(old)||old<0||old>=i||LINKS[old].d!==b.d||replaced.has(old))
      fail(i,"a revision must replace one earlier board of the same difficulty, once");
    replaced.add(old);
  }
  if(active.has(i))for(const g of b.g){
    const key=g.slice(1).map(w=>w.toLowerCase()).sort().join("|");
    if(quartets.has(key))fail(i,"repeats a group from board "+quartets.get(key)+": "+key);
    quartets.set(key,i);
    const group=key.split("|");
    for(let skip=0;skip<4;skip++){
      const trio=group.filter((_,j)=>j!==skip).join("|");
      if(b.prompt&&trios.has(trio))fail(i,"reuses three words from board "+trios.get(trio)+": "+trio);
      trios.set(trio,i);
    }
  }
  const words=b.g.flatMap(g=>g.slice(1)),low=words.map(w=>w.toLowerCase());
  if(new Set(low).size!==16)fail(i,"has a repeated word");
  for(const w of words)if(w.split(" ").some(t=>t.length>9&&!["Antarctica","Cuttlefish"].includes(t)))fail(i,`"${w}" is too long for a tile`);
  if(![1,2,3,4].includes(b.d))fail(i,"needs a difficulty d from 1 to 4");
  if(!b.n)fail(i,"has no note");
  for(const w in b.x)if(!words.includes(w)||b.x[w].some(g=>!Number.isInteger(g)||g<0||g>=4||g===(words.indexOf(w)>>2)))fail(i,`bad decoy entry "${w}"`);
  if(b.prompt!==undefined){
    if(typeof b.prompt!=="string"||!b.prompt.trim()||b.prompt.length>48)fail(i,"needs a short sorting question");
    if(active.has(i)&&prompts.has(b.prompt))fail(i,"repeats an active sorting question");
    if(active.has(i))prompts.add(b.prompt);
    if(new Set(b.g.map(g=>g[0].toLowerCase())).size!==4)fail(i,"needs four distinct categories");
    if(Object.keys(b.x).length)fail(i,"knowledge categories must be mutually exclusive");
  }else if(!Object.keys(b.x).length)fail(i,"has no decoys");
  const fits=words.map((w,k)=>[k>>2,...(b.x[w]||[])]),room=[4,4,4,4];
  const count=k=>k===16?1:fits[k].reduce((n,g)=>{if(!room[g])return n;room[g]--;n+=count(k+1);room[g]++;return n},0);
  const n=count(0);if(n!==1)fail(i,`has ${n} solutions`);
});
// Before guests reported their deck size, the shipped client had 96 boards.
// Keep at least one common board per level while supporting those clients.
for(const d of [1,2,3,4])if(!LINK_ACTIVE.some(i=>i<96&&LINKS[i].d===d))fail("pool","no legacy-compatible board for level "+d);
console.log("Easy, Medium, Hard, Genius:",[1,2,3,4].map(d=>LINK_ACTIVE.filter(i=>LINKS[i].d===d).length).join(", "));
console.log(`${LINK_ACTIVE.length} active boards, ${replaced.size} superseded, ${bad} problem${bad===1?"":"s"}`);
process.exit(bad?1:0);
