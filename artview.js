// FULL-SCREEN ART on each record page: tap the cover and it fills the screen on black, just the album.
// Where the browser allows it (Android, desktop, iPad) the browser bars go too. The music keeps playing.
// Tap again (or press Esc) to close.
(function(){
  const cover = document.querySelector('.record .print img');
  if (!cover) return;
  const v = document.createElement('div');
  v.className = 'artview'; v.hidden = true;
  v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Album art');
  v.innerHTML = '<img alt="">';
  document.body.append(v);
  const im = v.querySelector('img');
  const theme = document.querySelector('meta[name="theme-color"]');
  const themeWas = theme && theme.content;
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const open = () => {
    im.src = cover.src; im.alt = cover.alt;
    v.hidden = false; requestAnimationFrame(() => v.classList.add('on')); document.body.style.overflow = 'hidden';
    if (theme) theme.content = '#000000';
    const go = v.requestFullscreen || v.webkitRequestFullscreen;
    if (go) { try { const p = go.call(v); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  };
  const close = () => {
    if (v.hidden || !v.classList.contains('on')) return;
    v.classList.remove('on'); setTimeout(() => { v.hidden = true; }, 300); document.body.style.overflow = '';
    if (theme) theme.content = themeWas;
    if (fsEl()) { const out = document.exitFullscreen || document.webkitExitFullscreen; try { const p = out.call(document); if (p && p.catch) p.catch(() => {}); } catch (e) {} }
  };
  cover.addEventListener('click', open);
  v.addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  // leaving full screen another way (swipe, Esc, back) closes the art view too
  const left = () => { if (!fsEl()) close(); };
  document.addEventListener('fullscreenchange', left);
  document.addEventListener('webkitfullscreenchange', left);
})();
