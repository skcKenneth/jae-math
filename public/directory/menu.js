// Same keyboard and layout behaviour as BaseLayout on the compiled content pages.
(() => {
  const header = document.querySelector('.kc-head');
  if (!header) return;
  const toggle = header.querySelector('.kc-toggle');
  const nav = header.querySelector('.kc-nav');
  function expand(state) {
    toggle.setAttribute('aria-expanded', String(state));
    nav.dataset.open = String(state);
  }
  const offset = () => document.documentElement.style.setProperty('--reader-header-offset', header.offsetHeight + 12 + 'px');
  offset();
  if ('ResizeObserver' in window) new ResizeObserver(offset).observe(header);
  toggle.addEventListener('click', () => expand(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', () => expand(false));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      expand(false);
      toggle.focus();
    }
  });
  for (const event of ['click', 'focusin']) {
    document.addEventListener(event, e => {
      if (!header.contains(e.target)) expand(false);
    });
  }
  document.documentElement.classList.add('kc-ready');
})();
