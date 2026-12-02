// TICKETS on each show page. Tap a ticket type, pick how many, then pay on Stripe.
// The Cloudflare helper (worker.js) checks the 100 cap before anyone pays.
(function(){
  const box=document.querySelector('.tickets[data-show]'); if(!box) return;
  const show=box.dataset.show, note=box.querySelector('.note');
  const pick=document.createElement('div'); pick.className='pick'; note.before(pick);
  let left=null, tier=null, qty=1;

  if(new URLSearchParams(location.search).get('thanks')){
    const t=document.createElement('p'); t.className='thanks'; t.innerHTML='You’re in<span class="dot">.</span> Your receipt’s on its way by email. See you there.';
    box.prepend(t);
  }

  function draw(){
    if(!tier){ pick.innerHTML=''; pick.classList.remove('open'); return; }
    const el=box.querySelector(`[data-tier="${tier}"]`), price=+el.dataset.price, max=Math.min(10,left??10);
    qty=Math.max(1,Math.min(qty,max));
    pick.innerHTML=`<span class="tiny">How many?</span><span class="q"><button data-d="-1" aria-label="One less">−</button><b>${qty}</b><button data-d="1" aria-label="One more">+</button></span><a class="btn" href="#">Pay $${qty*price} →</a><p class="err tiny"></p>`;
    pick.classList.add('open');
  }
  function showLeft(){
    if(left===null) return;
    if(left<=0){ note.textContent='Sold out · under 16s free · all ages'; box.classList.add('sold'); tier=null; draw(); return; }
    note.textContent=(left<=25?`Only ${left} left`:`${left} of 100 left`)+' · under 16s free · all ages';
  }
  fetch('/api/tickets?show='+show).then(r=>r.json()).then(d=>{ if(typeof d.left==='number'){ left=d.left; showLeft(); } }).catch(()=>{});

  box.querySelectorAll('[data-tier]').forEach(a=>a.addEventListener('click',e=>{ e.preventDefault();
    if(box.classList.contains('sold')) return;
    box.querySelectorAll('[data-tier]').forEach(x=>x.classList.toggle('chosen',x===a));
    tier=a.dataset.tier; qty=1; draw(); }));

  pick.addEventListener('click',async e=>{
    const b=e.target.closest('button'); if(b){ qty+= +b.dataset.d; draw(); return; }
    const pay=e.target.closest('.btn'); if(!pay) return; e.preventDefault();
    const err=pick.querySelector('.err'); pay.textContent='One sec…';
    try{
      const r=await fetch('/api/tickets',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({show,tier,qty})});
      const d=await r.json(); if(d.url){ location.href=d.url; return; }
      if(typeof d.left==='number'){ left=d.left; showLeft(); }
      draw(); pick.querySelector('.err').textContent=d.error||'Something went wrong.';
    }catch(x){ draw(); pick.querySelector('.err').textContent='Couldn’t reach tickets. Try again in a moment.'; }
  });
})();
