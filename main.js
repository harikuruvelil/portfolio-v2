{
  // The little resistor in the nav shows which band you are on.
  const mini = [...document.querySelectorAll('.mini i')], bands = [...document.querySelectorAll('.band')];
  if (bands.length) {
    const mark = () => {
      const y = innerHeight * 0.45;
      bands.forEach((b, i) => { const r = b.getBoundingClientRect(); mini[i].classList.toggle('on', r.top < y && r.bottom > y); });
    };
    addEventListener('scroll', mark, { passive: true });
    addEventListener('resize', mark);
    mark();
  }

  // Opening a project grows its band into the next page's header, where the browser supports it.
  for (const b of bands) for (const a of b.querySelectorAll('a')) a.addEventListener('click', () => { bands.forEach(o => { o.style.viewTransitionName = ''; }); b.style.viewTransitionName = 'band'; });
  addEventListener('pageshow', () => bands.forEach(b => { b.style.viewTransitionName = ''; }));

  // The capstone clip plays only while it is on screen, and not under reduced motion.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    for (const v of document.querySelectorAll('video[data-loop]'))
      new IntersectionObserver(([e]) => e.isIntersecting ? v.play().catch(() => {}) : v.pause(), { threshold: 0.2 }).observe(v);
}
