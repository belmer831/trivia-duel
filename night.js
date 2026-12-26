// Room identity lasts for one game night. Only local records know the device profile.
(function(root){
  const palette=["#9ec9ff","#ffadad","#74e4c6","#ffda83","#d2afff","#ffb87f"];
  const modes={trivia:["Trivia","Quiz race"],word:["Wordplay","Co-op"],link:["Link Four","Puzzle race"],color:["Color Scramble","In testing"]};
  const fresh=({pid,name,tone,mark})=>({pid,name,tone,mark,score:0,rs:[0],a:null});
  function seat(existing,pid,label,preferred,reserved=existing){
    const base=Array.from(label.trim()||"Player").slice(0,16).join("");
    let name=base,n=2;
    while(reserved.some(p=>p.name.toLowerCase()===name.toLowerCase())){
      const suffix=" "+n++;
      name=base.slice(0,16-suffix.length)+suffix;
    }
    const free=i=>!existing.some(p=>p.tone===i);
    const tone=Number.isInteger(preferred)&&palette[preferred]&&free(preferred)?preferred:palette.findIndex((_,i)=>free(i));
    const first=Array.from(base)[0].toUpperCase();
    let mark=first;
    for(let i=2;reserved.some(p=>p.mark===mark);i++)mark=first+i;
    return fresh({pid,name,tone,mark});
  }
  function result(s,ranked,winner,teamPoints,max){
    const word=s.set.game==="word";
    const roster=word&&s.departed?s.players.concat(s.departed):s.players;
    const players=roster.map(({pid,name,tone,mark,score})=>({pid,name,tone,mark,score}));
    return {id:s.gid,game:s.set.game,players,at:Date.now(),ranked,winner:ranked?winner?.pid:null,
      ...(word?{wd:s.set.wd}:{}),teamPct:word?Math.round(teamPoints/max*100):null};
  }
  function standings(history,people){
    const table=new Map();
    function row(p){
      if(!table.has(p.pid))table.set(p.pid,{...p,wins:0,played:0});
      return table.get(p.pid);
    }
    people.forEach(row);
    for(const g of history)if(g.ranked)for(const p of g.players){
      const r=row(p);r.played++;if(g.winner===p.pid)r.wins++;
    }
    return [...table.values()].sort((a,b)=>b.wins-a.wins);
  }
  root.GameNight={palette,modes,fresh,seat,result,standings};
})(globalThis);
