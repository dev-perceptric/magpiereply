// Every page except the homepage: lines inside product screens arrive in turn, the pricing period switch,
// and the moving parts of the industry pages.
// Menus, feathers and reveals come from base.js, which loads first.
(() => {
  const { all, onMotion, still } = window.magpieSite;

  // Numbers the lines of each screen, so site.css can bring them in one after another.
  const LISTS = '.ui-lines, .ui-msgs, .ui-widget-b, .ui-phone-msgs, .ui-trace, .ui-list, .ui-chans, .ui-rule, .ui-chart';
  all(LISTS).forEach(list => [...list.children].forEach((line, index) => line.style.setProperty('--n', index)));

  all('[data-period-switch]').forEach(group => {
    const buttons = [...group.querySelectorAll('button')];
    buttons.forEach(button =>
      button.addEventListener('click', () => {
        const { period } = button.dataset;
        buttons.forEach(other => other.setAttribute('aria-pressed', String(other === button)));
        all('[data-monthly]').forEach(price => (price.textContent = price.dataset[period]));
        all('[data-period-note]').forEach(note => (note.hidden = note.dataset.periodNote !== period));
      })
    );
  });

  // Watches an element and keeps the class "moving" on it while it's on screen and motion isn't paused.
  function whileMoving(element, start = () => {}, stop = () => {}) {
    let isSeen = false;
    let isPaused = still;
    const update = () => {
      const isMoving = isSeen && !isPaused;
      element.classList.toggle('moving', isMoving);
      if (isMoving) start();
      else stop();
    };
    onMotion(paused => {
      isPaused = paused;
      update();
    });
    new IntersectionObserver(
      ([entry]) => {
        isSeen = entry.isIntersecting;
        update();
      },
      { threshold: 0.35 }
    ).observe(element);
  }

  // Buttons that each show one panel. They take turns until someone picks one, and wait while the pointer or focus is inside.
  all('[data-cycle]').forEach(box => {
    const buttons = [...box.querySelectorAll('button')];
    const panels = [...box.querySelector('.cycle-panels').children];
    let current = 0;
    let timer;
    let isPicked = false;
    const show = index => {
      current = index;
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
      panels.forEach((panel, i) => panel.classList.toggle('on', i === index));
    };
    const stop = () => clearInterval(timer);
    const start = () => {
      stop();
      if (isPicked) return box.classList.remove('moving');
      timer = setInterval(() => {
        if (!box.matches(':hover, :focus-within')) show((current + 1) % buttons.length);
      }, Number(box.dataset.cycle));
    };
    buttons.forEach((button, index) =>
      button.addEventListener('click', () => {
        isPicked = true;
        stop();
        box.classList.remove('moving');
        show(index);
      })
    );
    whileMoving(box, start, stop);
  });

  all('.map').forEach(map => whileMoving(map));

  // The row of tools: the arrows move it by one card.
  all('[data-strip]').forEach(strip => {
    const row = strip.querySelector('.tools-row');
    const buttons = [...strip.querySelectorAll('[data-move]')];
    const update = () => {
      buttons[0].disabled = row.scrollLeft < 8;
      buttons[1].disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 8;
    };
    buttons.forEach(button =>
      button.addEventListener('click', () => row.scrollBy({ left: Number(button.dataset.move) * (row.firstElementChild.offsetWidth + 20), behavior: still ? 'auto' : 'smooth' }))
    );
    row.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();
  });
})();
