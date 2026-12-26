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

  // Animated journeys (src/flow.mjs). They play step by step while on screen, one story after another.
  // Picking a story repeats that story. Picking a step stops there, and Play carries on.
  all('[data-flows]').forEach(player => {
    const HOLD = 2200;
    const tabs = [...player.querySelectorAll('.fl-tabs button')];
    const panels = [...player.querySelector('.cycle-panels').children];
    const playButton = player.querySelector('[data-play]');
    const icons = { true: 'M7 4v16M17 4v16', false: 'M7 4l13 8-13 8z' };
    const stories = panels.map(panel => {
      const flow = panel.querySelector('.flow');
      return {
        flow,
        steps: flow.dataset.steps.split(' ').map(step => {
          const [at, ms] = step.split(':');
          return { at, ms: Number(ms) };
        }),
        appearing: [...flow.querySelectorAll('[data-from]')],
        found: [...flow.querySelectorAll('[data-hit]')],
        current: [...flow.querySelectorAll('[data-on]')],
        buttons: [...flow.querySelectorAll('.fl-steps button')],
      };
    });
    let story = 0;
    let step = 0;
    let timer;
    let isOnScreen = false;
    let isStopped = still;
    let isPicked = false;

    function draw() {
      const { flow, steps, appearing, found, current, buttons } = stories[story];
      flow.dataset.at = steps[step].at;
      appearing.forEach(item => item.classList.toggle('in', step >= item.dataset.from && step <= (item.dataset.until ?? Infinity)));
      found.forEach(item => item.classList.toggle('hit', step >= item.dataset.hit));
      current.forEach(item => item.classList.toggle('now', item.dataset.on.split(' ').includes(String(step))));
      buttons.forEach((button, index) => {
        button.classList.toggle('done', index < step);
        if (index === step) button.setAttribute('aria-current', 'step');
        else button.removeAttribute('aria-current');
      });
      tabs.forEach((tab, index) => tab.setAttribute('aria-pressed', String(index === story)));
      panels.forEach((panel, index) => panel.classList.toggle('on', index === story));
      // On phones the tabs are one row that scrolls sideways, so keep the current one in view.
      const row = tabs[story].parentElement;
      row.scrollTo({ left: tabs[story].offsetLeft - (row.clientWidth - tabs[story].offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
    }
    function update() {
      clearTimeout(timer);
      const isPlaying = isOnScreen && !isStopped;
      player.classList.toggle('playing', isPlaying);
      playButton.querySelector('span').textContent = isStopped ? 'Play' : 'Pause';
      playButton.querySelector('svg').innerHTML = `<path d="${icons[!isStopped]}"/>`;
      if (!isPlaying) return;
      const { steps } = stories[story];
      const isLast = step === steps.length - 1;
      timer = setTimeout(next, steps[step].ms + (isLast ? HOLD : 0));
    }
    function next() {
      if (step < stories[story].steps.length - 1) step += 1;
      else {
        step = 0;
        if (!isPicked) story = (story + 1) % stories.length;
      }
      draw();
      update();
    }

    // The first story goes last, so it's the one left showing.
    for (story = stories.length - 1; story >= 0; story -= 1) {
      step = still ? stories[story].steps.length - 1 : 0;
      draw();
    }
    story = 0;
    onMotion(paused => (playButton.hidden = paused));
    tabs.forEach((tab, index) =>
      tab.addEventListener('click', () => {
        story = index;
        step = still ? stories[index].steps.length - 1 : 0;
        isPicked = true;
        isStopped = still;
        draw();
        update();
      })
    );
    stories.forEach(({ buttons }) =>
      buttons.forEach((button, index) =>
        button.addEventListener('click', () => {
          step = index;
          isPicked = true;
          isStopped = true;
          draw();
          update();
        })
      )
    );
    playButton.addEventListener('click', () => {
      isStopped = !isStopped;
      if (isStopped) update();
      else next();
    });
    whileMoving(
      player,
      () => {
        isOnScreen = true;
        update();
      },
      () => {
        isOnScreen = false;
        update();
      }
    );
  });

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
