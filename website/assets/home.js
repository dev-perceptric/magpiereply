// The homepage's own parts: pickers, the price calculator and the scenes that follow the scroll.
// Menus, feathers and reveals come from base.js, which loads first.
(() => {
  // The live demo used to be on this page, so old links still reach it.
  if (location.hash === '#demo') location.replace('/ai-agent/#demo');

  const { all, byId, clamp, onMotion, playOnce, still, whenDrawn } = window.magpieSite;

  const channelButtons = [...byId('chips').children];
  const channelChats = [...byId('stage').children];
  channelButtons.forEach((button, index) => {
    button.addEventListener('click', () => {
      channelButtons.forEach(other => other.setAttribute('aria-pressed', other === button));
      channelChats.forEach((chat, position) => (chat.hidden = position !== index));
    });
  });

  const HEADER = document.querySelector('header').offsetHeight;

  /* ---------- what the agent does: the agents light up in turn, or the one being pointed at.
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

  /* ---------- parts that take turns: the four steps, and the example procedures.
     They move on by themselves while they're on screen, and stay put once someone picks one ---------- */
  all('[data-turns]').forEach(group => {
    const turns = [...group.querySelectorAll('[data-turn]')];
    const shown = [...group.querySelectorAll('[data-panel]')];
    const wait = Number(group.dataset.turns);
    let current = 0;
    let timer = 0;
    let isPicked = false;
    let isPaused = true;
    let isOnScreen = false;
    group.style.setProperty('--turn', `${wait}ms`);
    group.classList.add('ready');

    function show(index) {
      current = index;
      turns.forEach((turn, position) => {
        turn.classList.toggle('on', position === index);
        turn.querySelector('button').setAttribute('aria-expanded', position === index);
      });
      shown.forEach((panel, position) => panel.classList.toggle('on', position === index));
    }
    function play() {
      clearTimeout(timer);
      const isPlaying = isOnScreen && !isPaused && !isPicked;
      group.classList.toggle('playing', isPlaying);
      if (!isPlaying) return;
      timer = setTimeout(() => {
        show((current + 1) % turns.length);
        play();
      }, wait);
    }
    turns.forEach((turn, index) =>
      turn.querySelector('button').addEventListener('click', () => {
        isPicked = true;
        show(index);
        play();
      })
    );
    onMotion(paused => {
      isPaused = paused;
      play();
    });
    new IntersectionObserver(
      ([entry]) => {
        isOnScreen = entry.isIntersecting;
        play();
      },
      { threshold: 0.35 }
    ).observe(group);
  });

  /* ---------- price calculator (keep in step with /pricing/) ---------- */
  const PLANS = [
    { name: 'Starter', price: 49, conversations: 300 },
    { name: 'Growth', price: 149, conversations: 1000 },
    { name: 'Business', price: 399, conversations: 3000 },
  ];
  const conversationsInput = byId('conv');
  const seatsInput = byId('seat');

  let coins = null;

  function updatePrices() {
    const conversations = Number(conversationsInput.value);
    const seats = Number(seatsInput.value);
    const picked = PLANS.findIndex(plan => conversations <= plan.conversations);
    byId('co').textContent = conversations.toLocaleString('en-US');
    byId('so').textContent = seats;
    byId('res').innerHTML = PLANS.map((plan, index) => {
      const limit = plan.conversations.toLocaleString('en-US');
      return `<div class="${index === picked ? 'on' : ''}">${plan.name}<strong>$${plan.price}</strong><span>up to ${limit}</span></div>`;
    }).join('');
    const team = seats === 1 ? 'just you' : `all ${seats} of you`;
    byId('fits').textContent = `${PLANS[picked].name} fits. That's $${PLANS[picked].price} a month for ${team}, with no extra charges.`;
    coins?.set(
      PLANS.map(plan => plan.price),
      picked
    );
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
      '.feature, .life, .meet, .box, .price > div, .apps2 > div, .team'
    ).forEach(element => {
      element.classList.add('rv');
      const perRow = element.matches('.little') ? 3 : 2;
      if (element.matches('.feature')) element.style.setProperty('--d', `${(placeInRow(element) % perRow) * 120}ms`);
      else if (element.matches('.price > div, .apps2 > div'))
        element.style.setProperty('--d', `${placeInRow(element) * 110}ms`);
    });
    all('.feature-show').forEach(show =>
      show.querySelectorAll('.mini-row').forEach((line, index) => line.style.setProperty('--n', index))
    );
    [...byId('apps').children].forEach((app, index) => app.style.setProperty('--n', index));

    playOnce(all('.rv, #apps'), 'in', { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
    playOnce(all('.scene'), 'play', { threshold: 0.35 });
  }

  drawThread();
  followScroll();
  document.fonts.ready.then(() => {
    drawThread();
    followScroll();
  });
})();
