// Every page: the menus, the feathers, the line drawings, the reading progress line and the reveals.
// The page is complete without it. People who ask for less motion get the controls and a still page.
(() => {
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

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') productMenu.open = false;
  });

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
    // Behind the closing words, where the page is dark from edge to edge.
    night: [
      [-0.02, 1.02, 0.4, -0.72, 0.085],
      [1.02, 1.04, 0.38, -2.4, 0.08],
      [0.62, -0.12, 0.24, 0.3, 0.05],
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
    kind: canvas.dataset.f,
    grown: still ? FULLY_GROWN : 0,
    sway: 0,
    speed: 0,
    isVisible: false,
  }));

  function paint(scene) {
    const { ctx, kind, width, height } = scene;
    const unit = kind === 'dark' ? width : clamp(width, 560, 1500);
    const layout = FEATHERS[kind] || (width < 760 ? FEATHERS.phone : FEATHERS.wide);
    ctx.clearRect(0, 0, width, height);
    layout.forEach(([x, y, length, angle, featherWidth], index) => {
      drawFeather(ctx, {
        x: x * width,
        y: y * height,
        length: length * unit,
        angle,
        width: featherWidth * unit,
        colors: kind === 'light' ? LIGHT : DARK,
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

  /* ---------- one switch for everything that moves by itself ---------- */
  const motionButtons = all('[data-motion]');
  const motionListeners = [];
  let isPaused = still;
  // Calls back right away, and again each time the switch changes.
  function onMotion(listener) {
    motionListeners.push(listener);
    listener(isPaused);
  }
  function setPaused(value) {
    isPaused = value;
    motionButtons.forEach(button => {
      const label = isPaused ? 'Play motion' : 'Pause motion';
      button.classList.toggle('paused', isPaused);
      if (button.dataset.motion === 'icon') button.setAttribute('aria-label', label);
      else button.textContent = label;
    });
    motionListeners.forEach(listener => listener(isPaused));
  }
  motionButtons.forEach(button => button.addEventListener('click', () => setPaused(!isPaused)));

  /* ---------- line drawings: loaded when the first one is about to be seen ---------- */
  const figuresUrl = document.currentScript.dataset.figures;
  const waiting = new Map();
  // Hands over the drawing in a box once it's there.
  const whenDrawn = (stage, callback) => waiting.set(stage, callback);
  const drawingObserver = new IntersectionObserver(
    entries => {
      entries
        .filter(entry => entry.isIntersecting)
        .forEach(async ({ target }) => {
          drawingObserver.unobserve(target);
          const { draw } = await import(figuresUrl);
          const drawing = draw(target);
          onMotion(paused => (paused ? drawing.rest() : drawing.play()));
          waiting.get(target)?.(drawing);
        });
    },
    { rootMargin: '300px 0px' }
  );
  all('[data-hairline]').forEach(stage => drawingObserver.observe(stage));

  /* ---------- what follows the scroll ---------- */
  function showProgress() {
    byId('prog').style.transform = `scaleX(${clamp(scrollY / (document.documentElement.scrollHeight - innerHeight))})`;
  }

  let lastScroll = scrollY;
  addEventListener(
    'scroll',
    () => {
      gust((scrollY - lastScroll) * 0.00003);
      lastScroll = scrollY;
      showProgress();
    },
    { passive: true }
  );

  // A panel that was hidden just came into view.
  addEventListener('magpie:shown', resizeScenes);

  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeScenes();
      showProgress();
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
    playOnce(all('.rv'), 'in', { threshold: 0.14, rootMargin: '0px 0px -6% 0px' });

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
  showProgress();

  // The homepage's own script (home.js) uses these too.
  window.magpieSite = { all, byId, clamp, onMotion, playOnce, still, whenDrawn };
})();
