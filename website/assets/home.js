// The homepage's behavior: menus, pickers, the price calculator and everything that moves as you scroll.
// The page is complete without it. People who ask for less motion get the controls and a still page.
(() => {
  // The live demo used to be on this page, so old links still reach it.
  if (location.hash === '#demo') location.replace('/ai-agent/#demo');

  const byId = id => document.getElementById(id);
  const all = selector => [...document.querySelectorAll(selector)];
  const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- controls ---------- */
  const offerBar = byId('bar');
  offerBar.querySelector('button').addEventListener('click', () => offerBar.remove());

  const menuButton = byId('mb');
  menuButton.addEventListener('click', () => {
    menuButton.setAttribute('aria-expanded', byId('nav').classList.toggle('open'));
  });
  const productMenu = document.querySelector('nav details');
  document.addEventListener('click', event => {
    if (!productMenu.contains(event.target)) productMenu.open = false;
  });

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

  const tourButtons = all('#list button');
  const tourDetails = all('#list .bd');
  const tourPanels = [...byId('win').children];
  tourButtons.forEach((button, index) => {
    button.addEventListener('click', () => {
      tourButtons.forEach(other => other.setAttribute('aria-expanded', other === button));
      showOnly(tourDetails, index);
      showOnly(tourPanels, index);
    });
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
  }
  conversationsInput.addEventListener('input', updatePrices);
  seatsInput.addEventListener('input', updatePrices);
  updatePrices();

  /* ---------- feathers: curved spines with fine barbs, drawn on canvas ---------- */
  const FULLY_GROWN = 1.17;
  const LIGHT = { base: '#dde5e2', tip: '#a5d3c7' };
  const DARK = { base: '#14493f', tip: '#1d6656' };
  // Each feather: x and y (share of the canvas), length, angle in radians, width.
  const FEATHERS = {
    dark: [
      [0.02, 0.3, 0.8, -0.75, 0.17],
      [0.5, 1.02, 0.75, -0.5, 0.16],
    ],
    phone: [
      [-0.06, 1.02, 0.36, -0.5, 0.07],
      [1.05, 1.04, 0.34, -2.55, 0.07],
      [0.62, -0.1, 0.26, 0.3, 0.05],
    ],
    wide: [
      [-0.03, 0.62, 0.36, -0.95, 0.075],
      [0.02, 1.04, 0.29, -0.36, 0.062],
      [1.04, 0.5, 0.34, -2.2, 0.072],
      [0.99, 1.05, 0.29, -2.78, 0.062],
      [0.3, -0.06, 0.2, 0.35, 0.045],
    ],
  };

  function drawFeather(ctx, { x, y, length, angle, width, colors, grown, sway }) {
    const barbs = Math.round(length / 4.2);
    const bend = t => -length * (0.09 + sway * 1.6) * Math.sin(Math.PI * t * 0.9);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + sway);
    ctx.lineWidth = 1.3;
    for (const side of [-1, 1]) {
      for (const isTip of [false, true]) {
        ctx.strokeStyle = isTip ? colors.tip : colors.base;
        ctx.beginPath();
        for (let i = 2; i <= barbs * grown; i += 1) {
          const t = i / barbs;
          const isGap = (i + side * 7) % 31 < 2;
          if (isGap || t > 0.68 !== isTip) continue;
          const opened = Math.min(1, (grown * barbs - i) / (barbs * 0.16));
          const taper = Math.pow(Math.sin(Math.PI * (0.05 + 0.93 * t)), 0.65);
          const barb = opened * width * taper * (side < 0 ? 0.72 : 1);
          const px = t * length;
          const py = bend(t);
          ctx.moveTo(px, py);
          ctx.quadraticCurveTo(px + barb * 0.3, py + side * barb * 0.45, px + barb * 0.85, py + side * barb);
        }
        ctx.stroke();
      }
    }
    ctx.strokeStyle = colors.base;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let t = -0.14; t <= Math.min(0.97, grown); t += 0.02) ctx.lineTo(t * length, bend(Math.max(0, t)));
    ctx.stroke();
    ctx.restore();
  }

  const scenes = all('canvas[data-f]').map(canvas => ({
    canvas,
    ctx: canvas.getContext('2d'),
    isDark: canvas.dataset.f === 'dark',
    grown: still ? FULLY_GROWN : 0,
    sway: 0,
    speed: 0,
    isVisible: false,
  }));

  function paint(scene) {
    const { ctx, isDark, width, height } = scene;
    const unit = isDark ? width : clamp(width, 560, 1500);
    const layout = isDark ? FEATHERS.dark : width < 760 ? FEATHERS.phone : FEATHERS.wide;
    ctx.clearRect(0, 0, width, height);
    layout.forEach(([x, y, length, angle, featherWidth], index) => {
      drawFeather(ctx, {
        x: x * width,
        y: y * height,
        length: length * unit,
        angle,
        width: featherWidth * unit,
        colors: isDark ? DARK : LIGHT,
        grown: clamp(scene.grown * 1.5 - index * 0.08, 0, FULLY_GROWN),
        sway: scene.sway * (1 + index * 0.22) * (index % 2 ? -1 : 1),
      });
    });
  }

  function resizeScenes() {
    const density = Math.min(devicePixelRatio || 1, 2);
    scenes.forEach(scene => {
      scene.width = scene.canvas.clientWidth;
      scene.height = scene.canvas.clientHeight;
      scene.canvas.width = scene.width * density;
      scene.canvas.height = scene.height * density;
      scene.ctx.setTransform(density, 0, 0, density, 0, 0);
      paint(scene);
    });
  }

  // The feathers settle like a spring, and the loop stops once they're still.
  let swayFrame = 0;
  function wakeFeathers() {
    if (!swayFrame && !still) swayFrame = requestAnimationFrame(swayFeathers);
  }
  function swayFeathers() {
    swayFrame = 0;
    let isMoving = false;
    scenes
      .filter(scene => scene.isVisible)
      .forEach(scene => {
        if (scene.grown < FULLY_GROWN) scene.grown += 0.011;
        scene.speed = (scene.speed - scene.sway * 0.012) * 0.955;
        scene.sway = clamp(scene.sway + scene.speed, -0.13, 0.13);
        if (scene.grown < FULLY_GROWN || Math.abs(scene.speed) > 0.00004 || Math.abs(scene.sway) > 0.0004) {
          paint(scene);
          isMoving = true;
        }
      });
    if (isMoving) wakeFeathers();
  }
  function gust(force) {
    scenes
      .filter(scene => scene.isVisible)
      .forEach(scene => {
        scene.speed += clamp(force, -0.0035, 0.0035);
      });
    wakeFeathers();
  }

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
      ? clamp(((60 - storyBox.top) / (storyBox.height - viewport + 60)) * 1.12)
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

  function onScrollFrame() {
    const viewport = innerHeight;
    byId('prog').style.transform = `scaleX(${clamp(scrollY / (document.documentElement.scrollHeight - viewport))})`;
    if (still) return;
    document.documentElement.style.setProperty('--p', Math.min(1, scrollY / 900));
    lightWords(viewport);
    followQuestion(viewport);
    stackUseCases(viewport);
  }

  let lastScroll = scrollY;
  let scrollFrame = 0;
  addEventListener(
    'scroll',
    () => {
      gust((scrollY - lastScroll) * 0.00003);
      lastScroll = scrollY;
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        onScrollFrame();
      });
    },
    { passive: true }
  );

  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeScenes();
      drawThread();
      onScrollFrame();
    }, 150);
  });

  /* ---------- reveals: things that play once, when they come into view ---------- */
  function playOnce(elements, className, options) {
    const observer = new IntersectionObserver(entries => {
      entries
        .filter(entry => entry.isIntersecting)
        .forEach(entry => {
          entry.target.classList.add(className);
          observer.unobserve(entry.target);
        });
    }, options);
    elements.forEach(element => observer.observe(element));
  }

  if (!still) {
    const placeInRow = element => [...element.parentElement.children].indexOf(element);
    all(
      '.row .head, .card, .panel, .meet, .box, .steps article, .three > div, .price > div, .apps2 > div, .team'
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

    playOnce(all('.rv, #apps'), 'in', { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });
    playOnce(all('.scene'), 'play', { threshold: 0.35 });

    const canvasObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          scenes.find(scene => scene.canvas === entry.target).isVisible = entry.isIntersecting;
        });
        wakeFeathers();
      },
      { threshold: 0.05 }
    );
    scenes.forEach(scene => canvasObserver.observe(scene.canvas));
    addEventListener('pointermove', event => event.pointerType === 'mouse' && gust(event.movementX * 0.00004), {
      passive: true,
    });
  }

  resizeScenes();
  drawThread();
  onScrollFrame();
  document.fonts.ready.then(() => {
    drawThread();
    onScrollFrame();
  });
})();
