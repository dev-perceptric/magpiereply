// Every page: nav border on scroll, the Product menu, reveal on scroll and the pricing period switch.
(() => {
  const nav = document.getElementById('nav');
  const onScroll = () => nav && nav.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const mega = document.getElementById('mega');
  const toggles = [document.getElementById('prodBtn'), document.getElementById('menuBtn')].filter(Boolean);
  const setOpen = open => {
    mega.classList.toggle('open', open);
    toggles.forEach(button => button.setAttribute('aria-expanded', String(open)));
  };
  toggles.forEach(button => button.addEventListener('click', event => {
    event.stopPropagation();
    setOpen(!mega.classList.contains('open'));
  }));
  document.addEventListener('click', event => {
    if (mega.classList.contains('open') && !mega.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') setOpen(false);
  });

  const reveal = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        reveal.unobserve(entry.target);
      }
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rv').forEach(el => reveal.observe(el));

  document.querySelectorAll('[data-period-switch]').forEach(group => {
    const buttons = group.querySelectorAll('button');
    buttons.forEach(button => button.addEventListener('click', () => {
      const period = button.dataset.period;
      buttons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      document.querySelectorAll('[data-monthly]').forEach(el => { el.textContent = el.dataset[period]; });
      document.querySelectorAll('[data-period-note]').forEach(el => { el.hidden = el.dataset.periodNote !== period; });
    }));
  });
})();
