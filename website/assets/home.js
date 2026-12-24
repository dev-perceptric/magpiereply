// The homepage's own parts: pickers, the price calculator and the scenes that follow the scroll.
// Menus, feathers and reveals come from base.js, which loads first.
(() => {
  // The live demo used to be on this page, so old links still reach it.
  if (location.hash === '#demo') location.replace('/ai-agent/#demo');

  const { all, byId, clamp, onMotion, playOnce, still, whenDrawn } = window.magpieSite;

  // Shows one panel and hides its siblings.
  const showOnly = (panels, chosen) => panels.forEach((panel, index) => (panel.hidden = index !== chosen));

  const channelButtons = [...byId('chips').children];
  const channelChats = [...byId('stage').children];
  channelButtons.forEach((button, index) => {
    button.addEventListener('click', () => {
      channelButtons.forEach(other => other.setAttribute('aria-pressed', other === button));
      showOnly(channelChats, index);
    });
  });

  /* ---------- product tour: scrolling goes through the tabs while the tour stays put, and picking a tab goes to it ---------- */
  const HEADER = document.querySelector('header').offsetHeight;
  const track = byId('track');
  const stick = track.querySelector('.stick');
  const tabs = all('#tour [role=tab]');
  const tourPanels = all('#tour [role=tabpanel]');
  let openTab = 0;

  function showTab(index) {
    if (index === openTab) return;
    openTab = index;
    tabs.forEach((tab, position) => {
      tab.setAttribute('aria-selected', position === index);
      tab.tabIndex = position === index ? 0 : -1;
    });
    showOnly(tourPanels, index);
    // On phones the row of tabs scrolls sideways, so it follows the open one.
    const tabRow = tabs[index].parentElement;
    tabRow.scrollTo({ left: tabs[index].offsetLeft - tabRow.offsetLeft - 40, behavior: still ? 'auto' : 'smooth' });
    // Feathers are drawn to fit, and a hidden panel has no size.
    dispatchEvent(new Event('magpie:shown'));
  }

  const staysPut = () => getComputedStyle(stick).position === 'sticky';
  const tourScroll = () => track.offsetHeight - stick.offsetHeight;

  function followTour() {
    if (!staysPut()) return;
    const progress = clamp((HEADER - track.getBoundingClientRect().top) / tourScroll());
    showTab(Math.min(tabs.length - 1, Math.floor(progress * tabs.length)));
  }

  function goToTab(index) {
    const top = track.getBoundingClientRect().top + scrollY - HEADER;
    if (staysPut()) scrollTo({ top: top + (tourScroll() * (index + 0.4)) / tabs.length, behavior: 'instant' });
    else if (scrollY > top) scrollTo({ top, behavior: 'instant' });
    showTab(index);
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => goToTab(index));
    tab.addEventListener('keydown', event => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = tabs[(index + step + tabs.length) % tabs.length];
      next.click();
      next.focus({ preventScroll: true });
    });
  });

  /* ---------- what the agent does: the three jobs light up in turn, or the one being pointed at.
     On narrow screens they stack, so the one in the middle of the screen lights up instead ---------- */
  const JOB_TURN = 4200;
  const jobs = all('.job');
  const stackedJobs = matchMedia('(max-width: 1000px)');
  let isPointingAtJob = false;
  let jobTimer = 0;
  const lightJob = chosen => jobs.forEach(job => job.classList.toggle('on', job === chosen));
  jobs.forEach(job => {
    ['pointerenter', 'focus'].forEach(type =>
      job.addEventListener(type, () => {
        isPointingAtJob = true;
        lightJob(job);
      })
    );
    ['pointerleave', 'blur'].forEach(type => job.addEventListener(type, () => (isPointingAtJob = false)));
  });
  onMotion(isPaused => {
    clearInterval(jobTimer);
    if (isPaused) return;
    jobTimer = setInterval(() => {
      if (isPointingAtJob || document.hidden || stackedJobs.matches) return;
      const lit = jobs.findIndex(job => job.classList.contains('on'));
      lightJob(jobs[(lit + 1) % jobs.length]);
    }, JOB_TURN);
  });
  const middleOfScreen = new IntersectionObserver(
    entries => {
      const entered = entries.find(entry => entry.isIntersecting);
      if (entered && stackedJobs.matches) lightJob(entered.target);
    },
    { rootMargin: '-50% 0px -50% 0px' }
  );
  jobs.forEach(job => middleOfScreen.observe(job));

  /* ---------- the word that changes in "Questions answered while you sleep" ---------- */
  const WORDS = ['sleep', 'pack orders', 'eat lunch', 'take a day off'];
  const WORD_TURN = 2800;
  const WORD_FADE = 260;
  const turningWord = byId('turn').firstElementChild;
  let wordIndex = 0;
  let wordTimer = 0;
  onMotion(isPaused => {
    clearInterval(wordTimer);
    if (isPaused) return;
    wordTimer = setInterval(() => {
      turningWord.classList.add('out');
      setTimeout(() => {
        wordIndex = (wordIndex + 1) % WORDS.length;
        turningWord.textContent = WORDS[wordIndex];
        turningWord.classList.remove('out');
      }, WORD_FADE);
    }, WORD_TURN);
  });

  /* ---------- price calculator (keep in step with /pricing/) ---------- */
  const PLANS = [
    { name: 'Starter', price: 49, seats: 3, conversations: 300 },
    { name: 'Growth', price: 149, seats: 10, conversations: 1000 },
  ];
  const EXTRA_SEAT = 15;
  const EXTRA_CONVERSATION = 0.1;
  const conversationsInput = byId('conv');
  const seatsInput = byId('seat');

  let coins = null;

  function updatePrices() {
    const conversations = Number(conversationsInput.value);
    const seats = Number(seatsInput.value);
    const totals = PLANS.map(plan =>
      Math.round(
        plan.price +
          Math.max(0, seats - plan.seats) * EXTRA_SEAT +
          Math.max(0, conversations - plan.conversations) * EXTRA_CONVERSATION
      )
    );
    const lowest = Math.min(...totals);
    byId('co').textContent = conversations.toLocaleString('en-US');
    byId('so').textContent = seats;
    byId('res').innerHTML = PLANS.map((plan, index) => {
      const isLowest = totals[index] === lowest;
      return `<div class="${isLowest ? 'on' : ''}">${plan.name}<strong>$${totals[index].toLocaleString('en-US')}</strong><span>a month${isLowest ? ', lower cost' : ''}</span></div>`;
    }).join('');
    coins?.set(totals);
  }
  conversationsInput.addEventListener('input', updatePrices);
  seatsInput.addEventListener('input', updatePrices);
  updatePrices();
  whenDrawn(document.querySelector('[data-hairline=coins]'), drawing => {
    coins = drawing;
    updatePrices();
  });

  /* ---------- the thread that joins the five steps ---------- */
  const nodes = all('.node');
  const [threadBase, threadLit] = byId('nodes').querySelectorAll('path');
  let threadLength = 0;

  function drawThread() {
    const points = nodes.map(node => {
      const isPlacedByCenter = getComputedStyle(node).position === 'absolute';
      return [node.offsetLeft + node.offsetWidth / 2, node.offsetTop + (isPlacedByCenter ? 0 : node.offsetHeight / 2)];
    });
    const isWide = points[4][0] - points[0][0] > 300;
    const path = points
      .map(([x, y], index) => {
        if (!index) return `M${x} ${y}`;
        const [fromX, fromY] = points[index - 1];
        const middle = (fromX + x) / 2;
        const curve = index % 2 ? 70 : -70;
        return isWide
          ? `C${middle} ${fromY} ${middle} ${y} ${x} ${y}`
          : `C${fromX + curve} ${fromY + (y - fromY) * 0.4} ${x - curve} ${fromY + (y - fromY) * 0.6} ${x} ${y}`;
      })
      .join('');
    threadBase.setAttribute('d', path);
    threadLit.setAttribute('d', path);
    threadLength = threadBase.getTotalLength();
  }

  /* ---------- what follows the scroll ---------- */
  const promise = byId('said');
  if (!still) {
    promise.innerHTML = [...promise.childNodes]
      .flatMap(node =>
        node.textContent
          .trim()
          .split(' ')
          .map(word => `<i class="${node.nodeType === Node.ELEMENT_NODE ? 'g' : ''}">${word}</i>`)
      )
      .join(' ');
  }
  const words = [...promise.children];
  const story = byId('trip');
  const storyPin = story.querySelector('.pin');
  const useCases = all('.uc');

  function lightWords(viewport) {
    const box = promise.getBoundingClientRect();
    const progress = clamp((viewport * 0.82 - box.top) / (box.height + viewport * 0.28));
    words.forEach((word, index) => word.classList.toggle('on', progress * words.length > index + 0.2));
  }

  function followQuestion(viewport) {
    const isPinned = getComputedStyle(storyPin).position === 'sticky';
    const storyBox = story.getBoundingClientRect();
    const nodesBox = byId('nodes').getBoundingClientRect();
    const progress = isPinned
      ? clamp(((HEADER - storyBox.top) / (storyBox.height - viewport + HEADER)) * 1.12)
      : clamp((viewport * 0.68 - nodesBox.top) / nodesBox.height);
    const point = threadBase.getPointAtLength(progress * threadLength);
    threadLit.style.strokeDashoffset = 1 - progress;
    byId('dot').setAttribute('cx', point.x);
    byId('dot').setAttribute('cy', point.y);
    nodes.forEach((node, index) => node.classList.toggle('on', progress >= index / 4 - 0.05));
  }

  function stackUseCases(viewport) {
    const isStacked = getComputedStyle(useCases[0]).position === 'sticky';
    const tops = useCases.map(card => card.getBoundingClientRect().top);
    useCases.forEach((card, index) => {
      const nextTop = tops[index + 1];
      const covered = isStacked && nextTop !== undefined ? clamp((viewport * 0.9 - nextTop) / (viewport * 0.8)) : 0;
      card.style.transform = covered ? `scale(${1 - 0.055 * covered})` : '';
    });
  }

  function followScroll() {
    if (still) return;
    const viewport = innerHeight;
    document.documentElement.style.setProperty('--p', Math.min(1, scrollY / 900));
    followTour();
    lightWords(viewport);
    followQuestion(viewport);
    stackUseCases(viewport);
  }

  let scrollFrame = 0;
  addEventListener(
    'scroll',
    () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        followScroll();
      });
    },
    { passive: true }
  );

  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      drawThread();
      followScroll();
    }, 150);
  });

  /* ---------- reveals ---------- */
  if (!still) {
    const placeInRow = element => [...element.parentElement.children].indexOf(element);
    all(
      '.card, .panel, .meet, .box, .steps article, .three > div, .price > div, .apps2 > div, .team'
    ).forEach(element => {
      element.classList.add('rv');
      if (element.matches('.steps article, .three > div, .price > div, .apps2 > div'))
        element.style.setProperty('--d', `${placeInRow(element) * 110}ms`);
      else if (element.matches('.card')) element.style.setProperty('--d', `${(placeInRow(element) % 2) * 140}ms`);
    });
    all('.shot').forEach(shot =>
      shot.querySelectorAll('.li, .say .ln').forEach((line, index) => line.style.setProperty('--n', index))
    );
    [...byId('apps').children].forEach((app, index) => app.style.setProperty('--n', index));

    playOnce(all('.rv:not(.panel), #apps'), 'in', { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
    playOnce(all('.panel'), 'in', { threshold: 0.04 });
    playOnce(all('.scene'), 'play', { threshold: 0.35 });
  }

  drawThread();
  followScroll();
  document.fonts.ready.then(() => {
    drawThread();
    followScroll();
  });
})();
