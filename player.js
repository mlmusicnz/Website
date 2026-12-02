// THE PLAYER. One audio element plays the whole record in order.
// It keeps going with the phone locked, and shows the song + cover on the lock screen.
(function(){
  const pl=document.getElementById('player'); if(!pl) return;
  const audio=document.getElementById('plAudio'), btn=document.getElementById('plBtn');
  const now=document.getElementById('plNow'), what=document.getElementById('plWhat'), len=document.getElementById('plLen');
  const rows=[...pl.querySelectorAll('.trk')]; let cur=-1;
  // Songs not out yet are greyed out ('locked') and get skipped
  const open=rows.map((r,i)=>r.classList.contains('locked')?-1:i).filter(i=>i>=0);
  if(!open.length) return;
  const step=(d)=>{ const k=open.indexOf(cur); return open[((k<0?0:k)+d+open.length)%open.length]; };
  const fmt=t=>isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'';
  function load(i,play=true){
    cur=i; const r=rows[cur]; if(!r||r.classList.contains('locked')) return;
    rows.forEach(x=>{x.classList.remove('on');x.querySelector('.bar').style.width=0});
    r.classList.add('on'); audio.src=r.dataset.src;
    now.textContent=r.querySelector('.tt').textContent;
    what.textContent='Now playing · '+String(cur+1).padStart(2,'0')+' / '+rows.length;
    if('mediaSession' in navigator){
      navigator.mediaSession.metadata=new MediaMetadata({title:now.textContent,artist:'Michael Llewellyn',album:pl.dataset.album,
        artwork:[{src:new URL(pl.dataset.art,location.href).href,sizes:'1200x1200',type:'image/jpeg'}]});
    }
    if(play) audio.play().catch(()=>{});
  }
  btn.addEventListener('click',()=>{ if(cur<0) load(open[0]); else if(audio.paused) audio.play(); else audio.pause(); });
  rows.forEach((r,i)=>r.addEventListener('click',()=>{ if(r.classList.contains('locked')) return; if(i===cur){ audio.paused?audio.play():audio.pause(); } else load(i); }));
  audio.addEventListener('play',()=>{btn.classList.add('playing');btn.setAttribute('aria-label','Pause')});
  audio.addEventListener('pause',()=>{btn.classList.remove('playing');btn.setAttribute('aria-label','Play')});
  audio.addEventListener('ended',()=>{ const k=open.indexOf(cur); if(k<open.length-1) load(open[k+1]); });   // straight on to the next song
  audio.addEventListener('timeupdate',()=>{
    const r=rows[cur]; if(!r||!audio.duration) return;
    r.querySelector('.bar').style.width=(audio.currentTime/audio.duration*100)+'%';
    r.querySelector('.d').textContent=fmt(audio.currentTime)+' / '+fmt(audio.duration);
    if('mediaSession' in navigator && navigator.mediaSession.setPositionState) try{navigator.mediaSession.setPositionState({duration:audio.duration,position:audio.currentTime,playbackRate:1})}catch(e){}
  });
  // Lock-screen buttons: next / previous song (not 10-second skips).
  // iPhones can reset these when a song loads, so they're set again every time playback starts.
  function lockScreen(){
    if(!('mediaSession' in navigator)) return;
    const ms=navigator.mediaSession;
    const set=(a,f)=>{ try{ ms.setActionHandler(a,f); }catch(e){} };
    set('seekbackward',null); set('seekforward',null);
    set('play',()=>audio.play()); set('pause',()=>audio.pause());
    set('previoustrack',()=>{ if(audio.currentTime>3) audio.currentTime=0; else load(step(-1)); });
    set('nexttrack',()=>load(step(1)));
    set('seekto',e=>{ audio.currentTime=e.seekTime; });
  }
  lockScreen();
  audio.addEventListener('play',lockScreen);
  audio.addEventListener('loadedmetadata',lockScreen);
})();
