// FULL-SCREEN ART on each record page: tap the cover and it fills the screen on black, just the album.
// The music keeps playing. Tap again (or press Esc) to close.
(function(){
  const cover = document.querySelector('.record .print img');
  if (!cover) return;
  const v = document.createElement('div');
  v.className = 'artview'; v.hidden = true;
  v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Album art');
  v.innerHTML = '<img alt="">';
  document.body.append(v);
  const im = v.querySelector('img');
  const close = () => { v.classList.remove('on'); setTimeout(() => { v.hidden = true; }, 300); document.body.style.overflow = ''; };
  cover.addEventListener('click', () => {
    im.src = cover.src; im.alt = cover.alt;
    v.hidden = false; requestAnimationFrame(() => v.classList.add('on')); document.body.style.overflow = 'hidden';
  });
  v.addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !v.hidden) close(); });
})();
