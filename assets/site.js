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
  const hoverMenu = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  toggles.forEach(button => button.addEventListener('click', event => {
    event.stopPropagation();
    if (hoverMenu && button.id === 'prodBtn') {
      setOpen(true);
      return;
    }
    setOpen(!mega.classList.contains('open'));
  }));
  document.addEventListener('click', event => {
    if (mega.classList.contains('open') && !mega.contains(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') setOpen(false);
  });

  // On screens with a mouse, the Product menu opens on hover and closes a moment after the pointer leaves the nav.
  const productButton = document.getElementById('prodBtn');
  if (productButton && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    let closeTimer;
    const openNow = () => {
      clearTimeout(closeTimer);
      setOpen(true);
    };
    const closeSoon = () => {
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => setOpen(false), 180);
    };
    productButton.addEventListener('mouseenter', openNow);
    mega.addEventListener('mouseenter', openNow);
    nav.addEventListener('mouseleave', closeSoon);
    nav.querySelectorAll('.nav-links > a, .nav-act a').forEach(link => link.addEventListener('mouseenter', closeSoon));
  }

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

// Rows of chips, notes and buttons wrap evenly: the last row never holds a single item.
(() => {
  const SELECTOR = '.logo-row, .hero-note, .ctas, .ui-draft-src, .demo-foot';
  const lines = row => {
    const tops = [];
    [...row.children].forEach(child => {
      const top = child.offsetTop;
      if (!tops.includes(top)) tops.push(top);
    });
    const perLine = tops.map(top => [...row.children].filter(child => child.offsetTop === top).length);
    return { count: tops.length, last: Math.min(...perLine) };
  };
  const balance = row => {
    row.style.maxWidth = '';
    row.classList.remove('stacked');
    const items = row.children.length;
    let { count, last } = lines(row);
    if (count < 2 || items < 3) return;
    const wanted = Math.floor(items / count);
    let width = row.getBoundingClientRect().width;
    for (let step = 0; step < 80 && last < wanted; step += 1) {
      width -= 8;
      row.style.maxWidth = `${width}px`;
      ({ count, last } = lines(row));
    }
    if (last < 2) {
      // Can't split evenly (three items on two lines): one item per line instead.
      row.style.maxWidth = '';
      row.classList.add('stacked');
    }
  };
  const run = () => document.querySelectorAll(SELECTOR).forEach(balance);
  let timer;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(run);
  window.addEventListener('load', run);
  run();
})();
