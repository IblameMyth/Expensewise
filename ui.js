(() => {
  addEventListener('pointermove', e => {
    const c = e.target.closest?.('.daily-budget-pane,.category-manager,.clear-month-panel,.about-feature-card,.about-highlight,.contact-method-card,.table-container');
    if (!c) return;
    const r = c.getBoundingClientRect();
    c.style.setProperty('--x', e.clientX - r.left + 'px');
    c.style.setProperty('--y', e.clientY - r.top + 'px');
  }, { passive: true });
  addEventListener('click', e => {
    if (!e.clientX || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (let n = 0; n < 8; n++) {
      const s = document.body.appendChild(document.createElement('i'));
      s.className = 'ui-spark';
      s.style.left = e.clientX + 'px';
      s.style.top = e.clientY + 'px';
      s.animate([{ transform: `rotate(${n * 45}deg) translateY(-6px)` }, { transform: `rotate(${n * 45}deg) translateY(-26px) scaleY(0)` }], 450).onfinish = () => s.remove();
    }
  }, true);
  const bar = document.body.appendChild(document.createElement('div'));
  bar.className = 'ui-progress';
  addEventListener('scroll', () => bar.style.scale = `${scrollY / Math.max(1, document.body.scrollHeight - innerHeight)} 1`, { passive: true });
  const hero = document.querySelector('.welcome-hero');
  if (!hero) return;
  hero.firstElementChild?.insertAdjacentHTML('beforeend', '<div class="ui-chips" aria-hidden="true"><span>✓ Log today’s spend</span><span>+ Your own categories</span></div>');
  hero.querySelector('h1')?.replaceChildren(...hero.querySelector('h1').textContent.trim().split(/\s+/).flatMap((w, n) => {
    const s = document.createElement('span');
    s.className = 'ui-word';
    s.textContent = w;
    s.style.animationDelay = n * 90 + 'ms';
    return [s, ' '];
  }));
  const panel = document.querySelector('.welcome-auth-panel');
  panel?.addEventListener('pointermove', e => {
    const r = panel.getBoundingClientRect();
    panel.style.transform = `perspective(700px) rotateY(${(e.clientX - r.left - r.width / 2) / 30}deg) rotateX(${(r.top + r.height / 2 - e.clientY) / 30}deg)`;
  });
  panel?.addEventListener('pointerleave', () => panel.style.transform = '');
  panel?.insertAdjacentHTML('beforebegin', '<div class="ui-orbit" aria-hidden="true"><i>₹</i><i>🛒</i><i>🏠</i><i>🚌</i></div>');
  document.querySelectorAll('.welcome-hero-actions a').forEach(a => {
    a.addEventListener('pointermove', e => {
      const r = a.getBoundingClientRect();
      a.style.translate = `${(e.clientX - r.left - r.width / 2) * .15}px ${(e.clientY - r.top - r.height / 2) * .25}px`;
    });
    a.addEventListener('pointerleave', () => a.style.translate = '');
  });
})();
