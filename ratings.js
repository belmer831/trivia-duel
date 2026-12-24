// A vote is scoped to a single play of one board. Only the four fields in payload leave this phone.
(() => {
  const endpoint = "https://link-four-ratings.brentelmer.chatgpt.site/v1/rate";
  const prefix = "td.linkRate.v1.";
  const labels = ["Bad","Okay","Good","Excellent"], icons = ["👎","😐","👍","❤️"];
  const memory = new Map(), sending = new Set();
  let dialog, target, update, retry, backoff = 5000;

  function get(key) {
    if (memory.has(key)) return memory.get(key);
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return memory.get(key); }
  }
  function store(key,row) {
    try { localStorage.setItem(key,JSON.stringify(row)); memory.delete(key); }
    catch { memory.set(key,row); }
  }
  function keys() {
    const list = new Set(memory.keys());
    try {
      for (let i=0; i<localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith(prefix)) list.add(k);
      }
    } catch {}
    return list;
  }
  function retryLater() {
    if (retry) return;
    retry = setTimeout(()=>{retry=null; flush()},backoff);
    backoff = Math.min(300000,backoff*2);
  }
  async function send(key) {
    const row = get(key);
    if (!row?.pending || sending.has(key)) return;
    sending.add(key);
    const {vote,board,rating,revision} = row;
    const controller = new AbortController(), timer=setTimeout(()=>controller.abort(),12000);
    try {
      const response = await fetch(endpoint,{
        method:"POST", credentials:"omit", referrerPolicy:"no-referrer",
        keepalive:true, signal:controller.signal, body:JSON.stringify({vote,board,rating,revision})
      });
      if (response.status!==200 || await response.text()!=="recorded") throw Error("Not recorded");
      if (get(key)?.revision===revision) {
        store(key,{...row,pending:false});
        backoff=5000;
        if (key===target) update?.();
      }
    } catch { retryLater(); }
    finally {
      clearTimeout(timer); sending.delete(key);
      if (get(key)?.revision!==revision) send(key);
    }
  }
  function flush() {
    for (const key of keys()) {
      const row=get(key);
      if (row?.pending) send(key);
      else if (row?.at<Date.now()-7*86400000) {
        try { localStorage.removeItem(key); } catch {}
        memory.delete(key);
      }
    }
  }
  function save(key,board,rating) {
    const previous=get(key);
    const vote=previous?.vote || Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
    if (rating!==previous?.rating) {
      store(key,{vote,board,rating,revision:(previous?.revision||0)+1,at:Date.now(),pending:true});
    }
    send(key);
  }
  function button(key) {
    const row=get(prefix+key);
    const icon=row?icons[row.rating-1]:"☆";
    const text=row?(row.pending?"Queued":"Rated"):"Rate";
    const label=row?`${labels[row.rating-1]} · ${row.pending?"Waiting to sync":"Saved"} · Change rating`:"Rate this puzzle";
    return `<button class="lrate" data-a="lrate" type="button" aria-haspopup="dialog" aria-label="${label}"><span aria-hidden="true">${icon}</span>${text}</button>`;
  }
  function open(key,board,refresh) {
    if (!dialog) {
      dialog=document.createElement("dialog");
      dialog.id="lrate-dialog";
      dialog.setAttribute("aria-labelledby","lrate-title");
      document.body.append(dialog);
      dialog.onclick=e=>{
        if (e.target===dialog || e.target.closest("[data-close]")) return dialog.close();
        const option=e.target.closest("[data-rank]");
        if (!option || !dialog.open) return;
        save(target,Number(dialog.dataset.board),Number(option.dataset.rank));
        dialog.close();
        update();
      };
    }
    target=prefix+key; update=refresh;
    const selected=get(target)?.rating;
    dialog.dataset.board=board;
    dialog.innerHTML=`<div class="lrbody">
      <div class="lrtitle"><h2 id="lrate-title">How was this puzzle?</h2><button type="button" data-close aria-label="Close">×</button></div>
      <div class="lrchoices">${labels.map((label,i)=>`<button type="button" data-rank="${i+1}" aria-pressed="${selected===i+1}"><span aria-hidden="true">${icons[i]}</span>${label}</button>`).join("")}</div>
      <p>Anonymous · Tap to ${selected?"change":"rate"}</p></div>`;
    dialog.showModal();
  }
  window.LinkRatings={button,open,close(){if(dialog?.open)dialog.close()}};
  addEventListener("online",flush);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)flush()});
  flush();
})();
