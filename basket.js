// THE ORDER (basket). Remembers what someone's added (in their own browser),
// shows a bar at the bottom of merch pages, and sends them to Stripe to pay for everything at once.
(function(){
  const CAT={
    'omd-vinyl':{name:"‘Oh My Darling’ vinyl",price:50,img:'images/merch/omd-vinyl.jpg'},
    'ig-tee':{name:"‘I’m Gorgeous’ tee",price:40,img:'images/merch/tee-im-gorgeous.jpg'}
  };
  const KEY='ml-order';
  let items=[]; try{ items=JSON.parse(localStorage.getItem(KEY)||'[]').filter(i=>CAT[i.id]); }catch(e){}
  const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(items)); }catch(e){} render(); };
  const count=()=>items.reduce((a,i)=>a+i.qty,0), total=()=>items.reduce((a,i)=>a+i.qty*CAT[i.id].price,0);

  // Back from paying: empty the order and say thanks
  const q=new URLSearchParams(location.search);
  if(q.get('thanks')){ items=[]; try{ localStorage.setItem(KEY,'[]'); }catch(e){}
    const s=document.querySelector('.intro .stamp'); if(s) s.textContent='Thank you · order in'; }

  const bar=document.createElement('div'); bar.className='bag';
  const panel=document.createElement('div'); panel.className='order';
  panel.innerHTML='<div><button class="x" aria-label="Close">×</button><p class="lbl">Your order</p><h2 id="oh"></h2><ul id="ol"></ul><div class="tot"><span>Subtotal</span><b id="ot"></b></div><a class="btn" href="#" id="oc">Checkout →</a><p class="err" id="oe"></p><p class="ship">Choose NZ Post or free pickup at a show on the next step.</p></div>';
  document.body.append(bar,panel);
  bar.addEventListener('click',()=>panel.classList.add('open'));
  panel.addEventListener('click',e=>{ if(e.target===panel||e.target.classList.contains('x')) panel.classList.remove('open'); });

  function render(){
    const n=count();
    bar.innerHTML=`<span>Your order · <b>${n}</b> ${n===1?'thing':'things'} · $${total()}</span><span class="go">Checkout →</span>`;
    bar.classList.toggle('show',n>0); document.body.classList.toggle('has-bag',n>0);
    panel.querySelector('#oh').innerHTML=`${n} ${n===1?'thing':'things'}<span class="dot">.</span>`;
    panel.querySelector('#ot').textContent='$'+total();
    panel.querySelector('#ol').innerHTML=items.map((i,k)=>`<li><img src="${CAT[i.id].img}" alt=""><div><div class="t">${CAT[i.id].name}</div><div class="q">${i.size?'SIZE '+i.size+' · ':''}QTY <button data-k="${k}" data-d="-1">−</button>${i.qty}<button data-k="${k}" data-d="1">+</button></div></div><span>$${i.qty*CAT[i.id].price}</span></li>`).join('');
    if(!n) panel.classList.remove('open');
  }
  panel.querySelector('#ol').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return;
    const it=items[+b.dataset.k]; it.qty=Math.min(10,it.qty+(+b.dataset.d)); if(it.qty<1) items.splice(+b.dataset.k,1); save(); });

  // Size buttons + "Add to order" on item pages
  document.querySelectorAll('.sizes span').forEach(s=>s.addEventListener('click',()=>{
    s.parentNode.querySelectorAll('span').forEach(x=>x.classList.toggle('on',x===s)); }));
  document.querySelectorAll('[data-add]').forEach(btn=>btn.addEventListener('click',e=>{ e.preventDefault();
    const id=btn.dataset.add, note=btn.parentNode.querySelector('.added');
    let size=null; const on=document.querySelector('.sizes span.on');
    if(document.querySelector('.sizes')){ if(!on){ if(note) note.textContent='Pick a size first.'; return; } size=on.textContent.trim(); }
    const ex=items.find(i=>i.id===id&&i.size===size); if(ex) ex.qty=Math.min(10,ex.qty+1); else items.push({id,size,qty:1});
    save(); if(note) note.textContent='Added to your order'+(size?' (size '+size+')':'')+'.'; }));

  panel.querySelector('#oc').addEventListener('click',async e=>{ e.preventDefault(); const err=panel.querySelector('#oe'); err.textContent='';
    e.target.textContent='One sec…';
    try{ const r=await fetch('/api/checkout',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items})});
      const d=await r.json(); if(d.url){ location.href=d.url; return; } err.textContent=d.error||'Something went wrong.'; }
    catch(x){ err.textContent='Couldn’t reach checkout. Try again in a moment.'; }
    e.target.textContent='Checkout →'; });
  render();
})();
