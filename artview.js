// FULL-SCREEN ART on each record page: tap the cover and it fills the screen on the cream paper.
// Tap the art again and the background goes black, just the album. Tap it once more for cream again.
// Tap outside the art (or press Esc) to close.
(function(){
  const cover = document.querySelector('.record .print img');
  if (!cover) return;
  const v = document.createElement('div');
  v.className = 'artview'; v.hidden = true;
  v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true'); v.setAttribute('aria-label', 'Album art');
  v.innerHTML = '<img alt=""><div class="artview-bar tiny"><span></span><button class="artview-x" type="button">Close ×</button></div>';
  document.body.append(v);
  const im = v.querySelector('img');
  const close = () => { v.classList.remove('on', 'dark'); setTimeout(() => { v.hidden = true; }, 300); document.body.style.overflow = ''; };
  cover.addEventListener('click', () => {
    im.src = cover.src; im.alt = cover.alt;
    v.hidden = false; requestAnimationFrame(() => v.classList.add('on')); document.body.style.overflow = 'hidden';
  });
  im.addEventListener('click', e => { e.stopPropagation(); v.classList.toggle('dark'); });
  v.addEventListener('click', close);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !v.hidden) close(); });
})();
