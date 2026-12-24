{
  // The nav is white-on-blue over the opening band, then turns solid.
  const nav = document.querySelector('.nav');
  const band = document.querySelector('.hero, .p-head');
  const setNav = () => nav.classList.toggle('solid', band.getBoundingClientRect().bottom < nav.offsetHeight);
  addEventListener('scroll', setNav, { passive: true });
  addEventListener('resize', setNav);
  setNav();

  // The capstone loop plays only while it is on screen, and not under reduced motion.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const v of document.querySelectorAll('video[data-loop]')) {
    if (still) continue;
    new IntersectionObserver(([e]) => e.isIntersecting ? v.play().catch(() => {}) : v.pause(), { threshold: 0.2 }).observe(v);
  }

  // Mark the section being read in a project page's side list.
  const links = [...document.querySelectorAll('.toc a')];
  if (links.length) {
    const heads = links.map(a => document.querySelector(a.hash));
    const mark = () => {
      let k = 0;
      heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.35) k = i; });
      links.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
}
