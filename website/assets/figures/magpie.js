// MagpieReply's own line drawings, one per idea on the homepage. Each mount() draws once and returns { set, destroy }.
// World space: +x runs down to the right, +y down to the left, z up. Draw from the far corner to the near one.
import HL from './hairline.js';
import { box, closest, disc, live, panel } from './parts.js';

const { Cam, circ, clamp, facing, fillet, fit, flatDot, hull, mk, open } = HL;
const { place, poly, proj, put, rad, ringAt, rrect, seg, solid, spring } = HL;
const { stepS, unproj } = HL;

export const FIGURES = {};

const scene = (svg, scale, corners, cy = 166) => {
  const C = Cam(45, 0.5, scale);
  fit(C, corners, 200, cy);
  return { C, P: proj(C), front: facing(C), g: mk('g', {}, svg) };
};
const light = (part, isOn) => part.sil.classList.toggle('hi', isOn);
const flat = (P, x0, y0, x1, y1, z, radius) =>
  poly(ringAt(P, rrect(x0, y0, x1, y1, radius), z));

/* ---------- tray: messages from every app drop into one inbox ---------- */
{
  const W = 124;
  const D = 92;
  const WALL = 17;
  const REST = [54, 78, 34, 60];
  const SPOTS = [
    [10, 10],
    [66, 10],
    [10, 50],
    [66, 50],
  ];
  const CARD = { w: 46, d: 32, h: 4 };

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.52, [
      [0, D, 0],
      [W, 0, 0],
      [W, D, -4],
      [10, 10, 84],
    ]);
    put(solid(g), box(P, front, 0, 0, W, D, -4, 1, 9, 1.6));
    put(solid(g), box(P, front, 0, 0, W, 4, 1, WALL, 2, 1));
    put(solid(g), box(P, front, 0, 0, 4, D, 1, WALL, 2, 1));

    const drops = SPOTS.map(([x, y]) =>
      mk(
        'path',
        { class: 'nf dash', d: flat(P, x, y, x + CARD.w, y + CARD.d, 1, 6) },
        g
      )
    );
    const cards = SPOTS.map(([x, y], index) => {
      const part = solid(g);
      return {
        x,
        y,
        part,
        face: mk('path', { class: 'nf' }, part.g),
        lines: mk('path', { class: 'nf' }, part.g),
        height: spring(REST[index], { eps: 0.02, k: 70, c: 14 }),
        drawn: NaN,
      };
    });
    put(solid(g), box(P, front, 0, D - 4, W, D, 1, WALL, 2, 1));
    put(solid(g), box(P, front, W - 4, 0, W, D, 1, WALL, 2, 1));

    const centers = SPOTS.map(([x, y]) =>
      P(x + CARD.w / 2, y + CARD.d / 2, 40)
    );
    const pick = active =>
      cards.forEach((card, index) => {
        light(card.part, index === active);
        card.height.t = active === index ? 3 : REST[index];
        drops[index].classList.toggle('hi', index === active);
      });
    pick(2);

    return live(
      stage,
      svg,
      dt => {
        let isMoving = false;
        cards.forEach(card => {
          if (stepS(card.height, dt)) isMoving = true;
          const z = card.height.x;
          if (z === card.drawn) return;
          card.drawn = z;
          const { x, y } = card;
          const top = z + CARD.h;
          put(
            card.part,
            box(P, front, x, y, x + CARD.w, y + CARD.d, z, top, 6, 1.2)
          );
          card.face.setAttribute(
            'd',
            poly(
              ringAt(
                P,
                circ(5.4, 28).map(q => ({ u: q.u + x + 12, v: q.v + y + 16 })),
                top
              )
            )
          );
          card.lines.setAttribute(
            'd',
            seg(P(x + 22, y + 12.5, top), P(x + 40, y + 12.5, top)) +
              seg(P(x + 22, y + 19.5, top), P(x + 34, y + 19.5, top))
          );
        });
        return isMoving;
      },
      ([px, py]) => {
        const distances = centers.map(([x, y]) => Math.hypot(x - px, y - py));
        pick(distances.indexOf(Math.min(...distances)));
      },
      () => pick(2),
      () => {}
    );
  }
  FIGURES.tray = {
    mount,
    tour: [[200, 90], [280, 150], [130, 150], [205, 200], null],
  };
}

/* ---------- loupe: a lens slides over a page and makes the facts bigger ---------- */
{
  const W = 104;
  const D = 128;
  const TOP = 4;
  const HEIGHT = 30;
  const LENS = 25;
  const ZOOM = 1.55;
  const REST = [44, 56];
  // Each row: [from, to, is a fact].
  const ROWS = [
    [[10, 58, true]],
    [
      [10, 44],
      [50, 92],
    ],
    [
      [10, 34],
      [40, 78, true],
    ],
    [[10, 92]],
    [
      [10, 48, true],
      [54, 84],
    ],
    [[10, 70]],
    [
      [10, 30],
      [36, 72, true],
    ],
    [[10, 60]],
  ].map((bits, row) =>
    bits.map(([from, to, isFact = false]) => [from, to, isFact, 16 + row * 14])
  );

  let lensCount = 0;

  function mount({ stage, svg }) {
    const { C, P, front, g } = scene(svg, 1.62, [
      [0, D, 0],
      [W + 14, 0, 0],
      [W, D, 0],
      [0, 0, 34],
    ]);
    put(solid(g), box(P, front, 7, 7, W + 7, D + 7, -5, -1, 7, 1.4));
    put(solid(g), box(P, front, 0, 0, W, D, 0, TOP, 7, 1.4));
    const bits = ROWS.flat();
    const bar = (isFact, parent) =>
      mk('path', { class: isFact ? 'sil hi' : 'sil' }, parent);
    bits.forEach(([from, to, isFact, y]) => {
      const half = isFact ? 3.6 : 1.4;
      bar(isFact, g).setAttribute(
        'd',
        flat(P, from, y - half, to, y + half, TOP, half)
      );
    });

    lensCount += 1;
    const clipId = `loupe-${lensCount}`;
    const lens = mk('g', {}, svg);
    const handle = solid(lens);
    const rim = solid(lens);
    const glass = mk('ellipse', {}, lens);
    const clip = mk('ellipse', {}, mk('clipPath', { id: clipId }, svg));
    const seen = mk('g', { 'clip-path': `url(#${clipId})` }, lens);
    const bigger = bits.map(([, , isFact]) => bar(isFact, seen));
    const edge = mk('ellipse', { class: 'nf' }, lens);
    [glass, clip, edge].forEach(ellipse => {
      ellipse.setAttribute('rx', (LENS - 4) * C.S);
      ellipse.setAttribute('ry', (LENS - 4) * C.S * C.k);
    });

    const at = REST.map(value => spring(value, { eps: 0.02, k: 60, c: 14 }));
    let drawn = '';

    return live(
      stage,
      svg,
      dt => {
        const isMoving = at.map(part => stepS(part, dt)).some(Boolean);
        const [x, y] = at.map(part => part.x);
        if (`${x},${y}` === drawn) return isMoving;
        drawn = `${x},${y}`;
        // The lens hangs over the page, so it stands a little nearer than the spot it shows.
        const lift = HEIGHT + 5 - TOP;
        const [screenX, screenY] = P(x, y, TOP);
        const [lx, ly] = unproj(C, screenX, screenY, HEIGHT + 5);
        put(
          handle,
          box(
            P,
            front,
            lx + LENS - 2,
            ly - 4,
            lx + LENS + 40,
            ly + 4,
            30,
            35,
            4
          )
        );
        put(rim, disc(P, front, lx, ly, LENS, HEIGHT, HEIGHT + 5, 1.2));
        [glass, clip, edge].forEach(ellipse =>
          place(ellipse, [screenX, screenY])
        );
        bits.forEach(([from, to, isFact, row], index) => {
          const half = (isFact ? 3.6 : 1.4) * ZOOM;
          const X = value => lx + (value - x) * ZOOM;
          const middle = ly + (row - y) * ZOOM;
          bigger[index].setAttribute(
            'd',
            flat(
              P,
              X(from),
              middle - half,
              X(to),
              middle + half,
              TOP + lift,
              half
            )
          );
        });
        return isMoving;
      },
      ([px, py]) => {
        const [x, y] = unproj(C, px, py, TOP);
        at[0].t = clamp(x, 22, W - 22);
        at[1].t = clamp(y, 20, D - 20);
      },
      () => REST.forEach((value, index) => (at[index].t = value)),
      () => {}
    );
  }
  FIGURES.loupe = {
    mount,
    tour: [[230, 90], [190, 130], [230, 180], [150, 200], null],
  };
}

/* ---------- shelf: a row of articles, and the one you need slides out ---------- */
{
  // Each book: thickness and height.
  const BOOKS = [
    [13, 62],
    [10, 54],
    [16, 66],
    [11, 58],
    [14, 50],
    [10, 64],
    [15, 56],
    [12, 61],
  ];
  const DEPTH = 40;
  const OUT = 22;
  const REST = 3;

  function mount({ stage, svg }) {
    const length = BOOKS.reduce((sum, [thickness]) => sum + thickness + 1.4, 0);
    const { P, front, g } = scene(svg, 1.72, [
      [-10, DEPTH + 26, -6],
      [length + 12, -6, 0],
      [length + 12, DEPTH + 26, -6],
      [0, 0, 64],
    ]);
    put(
      solid(g),
      box(P, front, -10, -6, length + 12, DEPTH + 26, -6, 0, 8, 1.6)
    );
    put(solid(g), box(P, front, -6, 2, -2, DEPTH - 2, 0, 44, 2, 0.8));
    let left = 0;
    const books = BOOKS.map(([thickness, height]) => {
      const x = left;
      left += thickness + 1.4;
      const part = solid(g);
      return {
        x,
        thickness,
        height,
        part,
        bands: mk('path', { class: 'nf' }, part.g),
        label: mk('path', { class: 'nf' }, part.g),
        out: spring(0, { eps: 0.02 }),
        drawn: NaN,
      };
    });
    put(solid(g), box(P, front, left, 2, left + 4, DEPTH - 2, 0, 44, 2, 0.8));

    const pick = active =>
      books.forEach((book, index) => {
        light(book.part, index === active);
        const distance = Math.abs(index - active);
        book.out.t = distance ? Math.max(0, 5 - distance * 3) : OUT;
      });
    pick(REST);

    const spines = books.map(book => P(book.x + 6, DEPTH, 30)[0]);
    return live(
      stage,
      svg,
      dt => {
        let isMoving = false;
        books.forEach(book => {
          if (stepS(book.out, dt)) isMoving = true;
          if (book.out.x === book.drawn) return;
          book.drawn = book.out.x;
          const { x, thickness, height } = book;
          const y = book.drawn;
          const spine = y + DEPTH;
          put(
            book.part,
            box(P, front, x, y, x + thickness, spine, 0, height, 1.6, 0.9)
          );
          const band = z =>
            seg(P(x + 1.6, spine, z), P(x + thickness - 1.6, spine, z));
          book.bands.setAttribute(
            'd',
            [7, 10, height - 9, height - 6].map(band).join('')
          );
          const middle = x + thickness / 2;
          book.label.setAttribute(
            'd',
            seg(P(middle, spine, 19), P(middle, spine, height - 18))
          );
        });
        return isMoving;
      },
      ([px]) => pick(closest(spines, px)),
      () => pick(REST),
      () => {}
    );
  }
  FIGURES.shelf = { mount, tour: [[130, 170], [235, 200], [180, 180], null] };
}

/* ---------- index: a box of customer cards, and only the right one comes up ---------- */
{
  const COUNT = 7;
  const PITCH = 13;
  const W = 92;
  const D = COUNT * PITCH + 8;
  const UP = 34;
  const REST = 4;
  const HIGH = 52;

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.56, [
      [-6, D + 6, -4],
      [W + 6, -6, 0],
      [W + 6, D + 6, -4],
      [0, 0, HIGH + 14],
    ]);
    put(solid(g), box(P, front, -6, -6, W + 6, D + 6, -4, 1, 7, 1.6));
    put(solid(g), box(P, front, -6, -6, W + 6, -2, 1, 30, 2, 1));
    put(solid(g), box(P, front, -6, -6, -2, D + 6, 1, 30, 2, 1));
    const cards = Array.from({ length: COUNT }, (_, index) => {
      const part = solid(g);
      return {
        y: 6 + index * PITCH,
        part,
        head: mk('path', { class: 'nf' }, part.g),
        lines: mk('path', { class: 'nf' }, part.g),
        up: spring(0, { eps: 0.02 }),
        drawn: NaN,
      };
    });
    put(solid(g), box(P, front, W + 2, -6, W + 6, D + 6, 1, 30, 2, 1));
    put(solid(g), box(P, front, -6, D + 2, W + 6, D + 6, 1, 30, 2, 1));
    const plate = [0, D + 6];
    mk(
      'path',
      {
        class: 'nf',
        d: poly(
          rrect(30, 10, 62, 22, 2).map(q => P(q.u + plate[0], plate[1], q.v))
        ),
      },
      g
    );

    const pick = active =>
      cards.forEach((card, index) => {
        light(card.part, index === active);
        card.up.t = index === active ? UP : 0;
      });
    pick(REST);

    return live(
      stage,
      svg,
      dt => {
        let isMoving = false;
        cards.forEach(card => {
          if (stepS(card.up, dt)) isMoving = true;
          if (card.up.x === card.drawn) return;
          card.drawn = card.up.x;
          const z = card.drawn + 2;
          const { y } = card;
          put(card.part, panel(P, 2, W - 2, z, z + HIGH, y - 1.4, y, 6));
          const top = z + HIGH;
          const dot = circ(6, 26).map(q => P(q.u + 15, y, q.v + top - 13));
          card.head.setAttribute('d', poly(dot));
          const line = (from, to, drop) =>
            seg(P(from, y, top - drop), P(to, y, top - drop));
          card.lines.setAttribute(
            'd',
            line(28, 62, 10) +
              line(28, 50, 16) +
              line(10, W - 12, 27) +
              line(10, W - 26, 34)
          );
        });
        return isMoving;
      },
      ([px, py]) =>
        pick(
          closest(
            cards.map(card => P(W / 2, card.y, HIGH)[1] - (px - 200) * 0.5),
            py - (px - 200)
          )
        ),
      () => pick(REST),
      () => {}
    );
  }
  FIGURES.index = { mount, tour: [[230, 110], [180, 150], [150, 190], null] };
}

/* ---------- stamp: a reply only goes out once it's been checked ---------- */
{
  const W = 118;
  const D = 92;
  const TOP = 4;
  const SPOT = [76, 46];
  const HIGH = 40;

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.66, [
      [0, D, -6],
      [W, 0, 0],
      [W, D, -6],
      [SPOT[0], SPOT[1], 96],
      [0, 0, 6],
    ]);
    put(solid(g), box(P, front, 5, 5, W + 5, D + 5, -7, -3, 7, 1.4));
    put(solid(g), box(P, front, 0, 0, W, D, -2, TOP, 7, 1.4));
    mk(
      'path',
      {
        class: 'nf',
        d: [
          [14, 44],
          [28, 40],
          [42, 44],
          [56, 36],
          [70, 42],
        ]
          .map(([y, to]) => seg(P(10, y, TOP), P(to, y, TOP)))
          .join(''),
      },
      g
    );
    const ring = radius =>
      poly(
        ringAt(
          P,
          circ(radius, 48).map(q => ({ u: q.u + SPOT[0], v: q.v + SPOT[1] })),
          TOP
        )
      );
    mk('path', { class: 'sil hi', d: ring(23) }, g);
    mk('path', { class: 'nf hi', d: ring(19.5) }, g);
    // The tick faces the reader: right and down on the screen, laid on the page.
    const tick = [
      [-6, 0],
      [-2, 5],
      [6.5, -5],
    ].map(([right, down]) =>
      P(SPOT[0] + right + down, SPOT[1] - right + down, TOP)
    );
    mk('path', { class: 'nf hi tick', d: open(tick) }, g);

    const [foot, neck, knob] = [solid(g), solid(g), solid(g)];
    const height = spring(HIGH, { eps: 0.02, k: 140, c: 15 });
    let drawn = NaN;
    const [x, y] = SPOT;

    return live(
      stage,
      svg,
      dt => {
        const isMoving = stepS(height, dt);
        if (height.x === drawn) return isMoving;
        drawn = height.x;
        const z = TOP + Math.max(0, drawn);
        put(foot, disc(P, front, x, y, 25, z, z + 9, 1.6));
        put(neck, disc(P, front, x, y, 6.5, z + 9, z + 25, 1));
        const dome = Array.from({ length: 13 }, (_, step) => {
          const angle = rad(step * 15 - 90);
          const around = circ(11.5 * Math.cos(angle) + 0.01, 32);
          return ringAt(
            P,
            around.map(q => ({ u: q.u + x, v: q.v + y })),
            z + 33 + 10 * Math.sin(angle)
          );
        });
        knob.sil.setAttribute('d', poly(hull(dome.flat())));
        return isMoving;
      },
      ([px, py]) => {
        const far = Math.hypot(px - 215, (py - 170) * 1.2);
        height.t = clamp((far - 30) * 0.6, 0, HIGH + 6);
      },
      () => (height.t = HIGH),
      () => {}
    );
  }
  FIGURES.stamp = { mount, tour: [[330, 90], [215, 170], [340, 80], null] };
}

/* ---------- pile: help articles stacked up, ready to learn from ---------- */
{
  // Each book: x, y, width, depth and thickness.
  const BOOKS = [
    [0, 0, 104, 84, 15],
    [6, 4, 92, 76, 11],
    [-2, 6, 98, 74, 16],
    [8, 2, 84, 78, 10],
    [4, 8, 86, 68, 13],
  ];
  const GAP = 0.8;
  const PART = 13;
  const REST = 3;

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.66, [
      [-4, 88, -4],
      [106, -4, 0],
      [106, 88, -4],
      [0, 0, 92],
    ]);
    let base = 0;
    const books = BOOKS.map(([x, y, width, depth, thickness]) => {
      const z = base;
      base += thickness + GAP;
      const part = solid(g);
      return {
        part,
        size: [x, y, x + width, y + depth, thickness],
        z,
        pages: mk('path', { class: 'nf lo' }, part.g),
        bands: mk('path', { class: 'nf' }, part.g),
        lift: spring(0, { eps: 0.02 }),
        drawn: NaN,
      };
    });
    const pick = active =>
      books.forEach((book, index) => {
        light(book.part, index === active);
        book.lift.t =
          (index >= active && active > 0 ? PART : 0) +
          (index > active ? PART : 0);
      });
    pick(REST);

    const middles = books.map(
      book => P(book.size[2], book.size[3], book.z + book.size[4] / 2)[1]
    );
    return live(
      stage,
      svg,
      dt => {
        let isMoving = false;
        books.forEach(book => {
          if (stepS(book.lift, dt)) isMoving = true;
          if (book.lift.x === book.drawn) return;
          book.drawn = book.lift.x;
          const [x0, y0, x1, y1, thickness] = book.size;
          const z = book.z + book.drawn;
          put(
            book.part,
            box(P, front, x0, y0, x1, y1, z, z + thickness, 2.4, 1)
          );
          const pages = [0.3, 0.5, 0.7].map(share => {
            const height = z + thickness * share;
            return seg(P(x1, y0 + 4, height), P(x1, y1 - 4, height));
          });
          book.pages.setAttribute('d', pages.join(''));
          const bands = [10, 14, 70].map(offset =>
            seg(
              P(x0 + offset, y1, z + 1.4),
              P(x0 + offset, y1, z + thickness - 1.4)
            )
          );
          const title = seg(
            P(x0 + 24, y1, z + thickness / 2),
            P(x0 + 58, y1, z + thickness / 2)
          );
          book.bands.setAttribute('d', bands.join('') + title);
        });
        return isMoving;
      },
      ([, py]) => pick(closest(middles, py)),
      () => pick(REST),
      () => {}
    );
  }
  FIGURES.pile = { mount, tour: [[200, 230], [200, 180], [200, 120], null] };
}

/* ---------- reels: a tape of past chats, played back ---------- */
{
  const W = 136;
  const D = 88;
  const TOP = 14;
  const REELS = [
    [38, 36],
    [98, 36],
  ];

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.52, [
      [0, D, -4],
      [W, 0, 0],
      [W, D, -4],
      [0, 0, 26],
    ]);
    put(solid(g), box(P, front, 0, 0, W, D, -4, TOP, 9, 1.8));
    mk('path', { class: 'nf', d: flat(P, 8, 6, W - 8, 66, TOP, 6) }, g);
    [0, 1, 2, 3].forEach(index => {
      const x = 14 + index * 17;
      const key = solid(g);
      put(key, box(P, front, x, 71, x + 13, 82, TOP, TOP + 4, 2, 0.8));
      light(key, index === 1);
    });
    mk(
      'path',
      {
        class: 'nf',
        d: [96, 102, 108, 114, 120]
          .map(x => seg(P(x, 72, TOP), P(x, 81, TOP)))
          .join(''),
      },
      g
    );
    const reels = REELS.map(([x, y], index) => {
      const tape = solid(g);
      const hub = solid(g);
      light(tape, index === 1);
      return { x, y, tape, hub, spokes: mk('path', { class: 'nf' }, g) };
    });
    const turn = spring(0, { eps: 0.002, k: 30, c: 11 });
    let drawn = NaN;

    return live(
      stage,
      svg,
      dt => {
        const isMoving = stepS(turn, dt);
        if (turn.x === drawn) return isMoving;
        drawn = turn.x;
        const wound = [23 - drawn * 6, 17 + drawn * 6];
        reels.forEach(({ x, y, tape, hub, spokes }, index) => {
          put(tape, disc(P, front, x, y, wound[index], TOP, TOP + 6, 1.2));
          put(hub, disc(P, front, x, y, 9, TOP + 6, TOP + 8, 1));
          const angle = drawn * 5;
          const lines = [0, 1, 2].map(spoke => {
            const a = angle + (spoke * Math.PI * 2) / 3;
            const point = radius =>
              P(x + radius * Math.cos(a), y + radius * Math.sin(a), TOP + 8);
            return seg(point(2.4), point(7));
          });
          spokes.setAttribute('d', lines.join(''));
        });
        return isMoving;
      },
      ([px]) => (turn.t = clamp((px - 60) / 280, 0, 1)),
      () => (turn.t = 0),
      () => {}
    );
  }
  FIGURES.reels = { mount, tour: [[90, 160], [330, 170], [200, 150], null] };
}

/* ---------- gate: a reply waits until a person lets it through ---------- */
{
  const W = 150;
  const D = 74;
  const POST = 78;
  const CARD = { w: 38, d: 32 };

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.52, [
      [0, D, -5],
      [W, -14, 0],
      [W, D, -5],
      [POST, -8, 70],
      [0, 0, 20],
    ]);
    put(solid(g), box(P, front, 0, -14, W, D, -5, 0, 9, 1.8));
    mk(
      'path',
      {
        class: 'nf dash',
        d:
          seg(P(8, 14, 0), P(W - 8, 14, 0)) + seg(P(8, 64, 0), P(W - 8, 64, 0)),
      },
      g
    );
    const behind = mk('g', {}, g);
    put(solid(g), box(P, front, POST - 6, -10, POST + 6, 2, 0, 34, 3, 1));
    const arm = solid(g);
    const stripes = mk('path', { class: 'nf' }, g);
    const hinge = solid(g);
    put(hinge, box(P, front, POST - 6, -10, POST + 6, 2, 34, 38, 3, 1));
    const infront = mk('g', {}, g);

    const card = solid(behind);
    light(card, true);
    const face = mk('path', { class: 'nf' }, card.g);
    const lines = mk('path', { class: 'nf' }, card.g);
    const lift = spring(0, { eps: 0.004, k: 70, c: 13 });
    const along = spring(18, { eps: 0.03, k: 34, c: 11 });
    let drawn = '';

    return live(
      stage,
      svg,
      dt => {
        const isLifting = stepS(lift, dt);
        // The card only moves once the arm is out of its way.
        const wantsThrough = along.goal ?? 18;
        along.t = lift.x > 0.6 || wantsThrough === 18 ? wantsThrough : along.t;
        const isSliding = stepS(along, dt);
        const isWaiting = along.t !== wantsThrough;
        const key = `${lift.x},${along.x}`;
        if (key === drawn) return isLifting || isSliding || isWaiting;
        drawn = key;

        const angle = rad(clamp(lift.x, -0.05, 1.1) * 62);
        const point = (x, reach, thick) =>
          P(
            x,
            2 + reach * Math.cos(angle) - thick * Math.sin(angle),
            25 + reach * Math.sin(angle) + thick * Math.cos(angle)
          );
        const corners = [POST - 2.4, POST + 2.4].flatMap(x => [
          point(x, 0, 0),
          point(x, 64, 0),
          point(x, 64, 7),
          point(x, 0, 7),
        ]);
        arm.sil.setAttribute(
          'd',
          poly(
            fillet(
              hull(corners),
              hull(corners).map(() => 2)
            )
          )
        );
        stripes.setAttribute(
          'd',
          [12, 20, 32, 40, 52, 60]
            .map(reach =>
              seg(point(POST + 2.4, reach, 0), point(POST + 2.4, reach + 3, 7))
            )
            .join('')
        );

        const x = along.x;
        const y = 23;
        const parent = x + CARD.w / 2 > POST ? infront : behind;
        if (card.g.parentNode !== parent) parent.appendChild(card.g);
        put(card, box(P, front, x, y, x + CARD.w, y + CARD.d, 1, 7, 5, 1.2));
        const dot = circ(4.8, 26).map(q => ({
          u: q.u + x + 10,
          v: q.v + y + 16,
        }));
        face.setAttribute('d', poly(ringAt(P, dot, 7)));
        lines.setAttribute(
          'd',
          seg(P(x + 19, y + 12, 7), P(x + 33, y + 12, 7)) +
            seg(P(x + 19, y + 19, 7), P(x + 28, y + 19, 7))
        );
        return isLifting || isSliding || isWaiting;
      },
      ([px]) => {
        const isOpen = px > 190;
        lift.t = isOpen ? 1 : along.x > 40 ? 1 : 0;
        along.goal = isOpen ? 104 : 18;
      },
      () => {
        lift.t = 0.16;
        along.goal = 18;
      },
      () => {}
    );
  }
  FIGURES.gate = { mount, tour: [[110, 150], [300, 190], [320, 200], null] };
}

/* ---------- coins: what each plan costs, one coin for every $25 a month ---------- */
{
  const COIN = 25;
  const MOST = 30;
  const THICK = 3.7;
  // Where the stacks stand. data-stacks="3" on the stage draws three, one for each plan.
  const TWO = [
    [24, 78],
    [78, 24],
  ];
  const THREE = [
    [4, 98],
    [51, 51],
    [98, 4],
  ];

  function mount({ stage, svg }) {
    const isThree = stage.dataset.stacks === '3';
    const edge = isThree ? 24 : 4;
    const { P, front, g } = scene(
      svg,
      1.7,
      [
        [-edge, 102 + edge, -5],
        [102 + edge, -edge, 0],
        [106, 106, -5],
        [24, 24, 100],
      ],
      160
    );
    const stacks = (isThree ? THREE : TWO).map(([x, y]) => {
      const foot = solid(g);
      put(foot, disc(P, front, x, y, 31, -5, 0, 1.6));
      return {
        x,
        y,
        count: spring(0, { eps: 0.01, k: 40, c: 12 }),
        drawn: NaN,
      };
    });
    stacks.forEach(stack => {
      stack.coins = Array.from({ length: MOST }, () => solid(g));
    });

    return live(
      stage,
      svg,
      dt => {
        let isMoving = false;
        stacks.forEach(({ x, y, count, coins, drawn }, index) => {
          if (stepS(count, dt)) isMoving = true;
          if (count.x === drawn) return;
          stacks[index].drawn = count.x;
          coins.forEach((coin, order) => {
            const landed = clamp(count.x - order, 0, 1);
            coin.g.style.opacity = landed;
            if (!landed) return;
            const z = order * THICK + (1 - landed) * 16;
            const wobble = [
              Math.sin(order * 2.3 + index) * 1.1,
              Math.cos(order * 1.7 + index) * 1.1,
            ];
            put(
              coin,
              disc(
                P,
                front,
                x + wobble[0],
                y + wobble[1],
                21,
                z,
                z + THICK - 0.5,
                2.6
              )
            );
          });
        });
        return isMoving;
      },
      () => {},
      () => {},
      (totals, picked = totals.indexOf(Math.min(...totals))) => {
        stacks.forEach((stack, index) => {
          stack.count.t = clamp(Math.round(totals[index] / COIN), 1, MOST);
          stack.coins.forEach(coin => light(coin, index === picked));
        });
      }
    );
  }
  FIGURES.coins = { mount, tour: [null] };
}

/* ---------- shops: a street at night, with one light still on ---------- */
{
  const LENGTH = 42;
  const DEPTH = 40;
  // Each shop: wall height, and whether it has a floor above.
  const SHOPS = [
    [66, true],
    [36, false],
    [58, true],
    [40, false],
  ];
  const REST = 2;
  const GAP = 3;
  const TOTAL = SHOPS.length * (LENGTH + GAP);

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.36, [
      [-10, DEPTH + 40, -5],
      [TOTAL + 10, -6, 0],
      [TOTAL + 10, DEPTH + 40, -5],
      [0, 0, 74],
    ]);
    put(solid(g), box(P, front, -10, -6, TOTAL + 10, DEPTH + 40, -5, 0, 10, 2));
    mk(
      'path',
      {
        class: 'nf lo',
        d: seg(P(-2, DEPTH + 26, 0), P(TOTAL + 4, DEPTH + 26, 0)),
      },
      g
    );
    const onWall = (x0, z0, x1, z1, radius = 1) =>
      poly(rrect(x0, z0, x1, z1, radius).map(q => P(q.u, DEPTH, q.v)));

    const shops = SHOPS.map(([height, hasFloor], index) => {
      const x = index * (LENGTH + GAP);
      const group = mk('g', {}, g);
      put(
        solid(group),
        box(P, front, x, 0, x + LENGTH, DEPTH, 0, height, 1.6, 2.6)
      );
      const windows = [mk('path', { class: 'sil' }, group)];
      windows[0].setAttribute('d', onWall(x + 5, 6, x + 24, 21));
      mk('path', { class: 'sil', d: onWall(x + 28, 0, x + 37, 21) }, group);
      flatDot(group, { S: 1.4, k: 1 }, 0.9, 'dot m');
      place(group.lastChild, P(x + 35, DEPTH, 10));
      if (hasFloor) {
        [6, 24].forEach(offset =>
          windows.push(
            mk(
              'path',
              {
                class: 'sil',
                d: onWall(x + offset, 40, x + offset + 12, 54),
              },
              group
            )
          )
        );
      }
      // The awning leans out from the wall, with stripes down it.
      const top = u => P(x + u, DEPTH, 32);
      const low = u => P(x + u, DEPTH + 10, 24);
      const drop = u => P(x + u, DEPTH + 10, 21);
      const awning = mk('path', { class: 'sil' }, group);
      awning.setAttribute(
        'd',
        poly(
          [top(2), top(LENGTH - 2), low(LENGTH - 2), drop(LENGTH - 2)].concat([
            drop(2),
            low(2),
          ])
        )
      );
      mk(
        'path',
        {
          class: 'nf',
          d:
            seg(low(2), low(LENGTH - 2)) +
            [9.6, 17.2, 24.8, 32.4].map(u => seg(top(u), low(u))).join(''),
        },
        group
      );
      return { windows, awning, middle: P(x + LENGTH / 2, DEPTH, 20)[0] };
    });

    [20, 110].forEach(x => {
      put(solid(g), disc(P, front, x, DEPTH + 32, 3, 0, 2, 0.6));
      put(solid(g), disc(P, front, x, DEPTH + 32, 0.9, 2, 34, 0.3));
      put(
        solid(g),
        box(P, front, x - 3, DEPTH + 29, x + 3, DEPTH + 35, 34, 41, 1.6, 0.8)
      );
    });

    const pick = active =>
      shops.forEach(({ windows, awning }, index) => {
        const isOn = index === active;
        windows.forEach(pane => pane.classList.toggle('hi', isOn));
        awning.classList.toggle('hi', isOn);
      });
    pick(REST);

    return live(
      stage,
      svg,
      () => false,
      ([px]) =>
        pick(
          closest(
            shops.map(shop => shop.middle),
            px
          )
        ),
      () => pick(REST),
      () => {}
    );
  }
  FIGURES.shops = { mount, tour: [[110, 150], [170, 180], [290, 220], null] };
}

/* ---------- parcel: an order with its lid lifted, for customer service ---------- */
{
  const W = 92;
  const D = 70;
  const H = 46;
  const WALL = 3;
  const REST = 20;

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.62, [
      [0, D, 0],
      [W, 0, 0],
      [W, D, 0],
      [0, 0, 104],
    ]);
    put(solid(g), box(P, front, 0, 0, W, D, 0, 2, 3, 1));
    put(solid(g), box(P, front, 0, 0, W, WALL, 2, H, 1.4, 0.8));
    put(solid(g), box(P, front, 0, 0, WALL, D, 2, H, 1.4, 0.8));
    const [jar, cap] = [solid(g), solid(g)];
    light(jar, true);
    put(solid(g), box(P, front, 0, D - WALL, W, D, 2, H, 1.4, 0.8));
    put(solid(g), box(P, front, W - WALL, 0, W, D, 2, H, 1.4, 0.8));
    const onFront = (x0, z0, x1, z1) =>
      poly(rrect(x0, z0, x1, z1, 2).map(q => P(q.u, D, q.v)));
    mk('path', { class: 'nf', d: onFront(12, 10, 46, 32) }, g);
    mk(
      'path',
      {
        class: 'nf lo',
        d:
          seg(P(17, D, 26), P(40, D, 26)) +
          seg(P(17, D, 21), P(34, D, 21)) +
          seg(P(17, D, 16), P(38, D, 16)),
      },
      g
    );
    const lid = solid(g);
    const tape = mk('path', { class: 'nf' }, lid.g);
    const lift = spring(REST, { eps: 0.02, k: 90, c: 13 });
    let drawn = NaN;

    return live(
      stage,
      svg,
      dt => {
        const isMoving = stepS(lift, dt);
        if (lift.x === drawn) return isMoving;
        drawn = lift.x;
        const up = Math.max(0, drawn);
        const base = 4 + up * 0.62;
        put(jar, disc(P, front, W / 2, D / 2, 18, base, base + 28, 1.6));
        put(cap, disc(P, front, W / 2, D / 2, 14, base + 28, base + 34, 1.4));
        const z = H + up;
        put(lid, box(P, front, -2, -2, W + 2, D + 2, z, z + 10, 3, 1.4));
        const middle = W / 2;
        tape.setAttribute(
          'd',
          [middle - 6, middle + 6]
            .map(x =>
              open([P(x, -2, z + 10), P(x, D + 2, z + 10), P(x, D + 2, z)])
            )
            .join('')
        );
        return isMoving;
      },
      ([, py]) => (lift.t = clamp((230 - py) * 0.4, 0, 46)),
      () => (lift.t = REST),
      () => {}
    );
  }
  FIGURES.parcel = { mount, tour: [[200, 110], [200, 230], [200, 150], null] };
}

/* ---------- till: a card taps the reader, for sales ---------- */
{
  const SIZE = 112;
  const TOP = 14;
  const READER = { x: 26, y: 14, w: 58, d: 88 };
  const CARD = { x: 46, y: 6, w: 56, d: 36 };
  const REST = 34;
  const TAPPED = 5;

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.6, [
      [0, SIZE, -5],
      [SIZE, 0, 0],
      [SIZE, SIZE, -5],
      [CARD.x, CARD.y, 66],
    ]);
    put(solid(g), box(P, front, 0, 0, SIZE, SIZE, -5, 0, 12, 1.8));
    const { x, y, w, d } = READER;
    put(solid(g), box(P, front, x, y, x + w, y + d, 0, TOP, 9, 2));
    const screen = mk(
      'path',
      {
        class: 'sil',
        d: flat(P, x + 8, y + 26, x + w - 8, y + 46, TOP, 3),
      },
      g
    );
    const keys = [0, 1, 2]
      .flatMap(row => [0, 1, 2].map(column => [column, row]))
      .map(([column, row]) => {
        const left = x + 8 + column * 15;
        const top = y + 52 + row * 11;
        return flat(P, left, top, left + 11, top + 7, TOP, 2.4);
      });
    mk('path', { class: 'nf', d: keys.join('') }, g);
    // The three waves that mean "tap here".
    mk(
      'path',
      {
        class: 'nf lo',
        d: [6, 10, 14]
          .map(radius =>
            open(
              circ(radius, 40)
                .slice(3, 18)
                .map(q => P(q.u + x + w / 2, q.v + y + 6, TOP))
            )
          )
          .join(''),
      },
      g
    );
    const card = solid(g);
    light(card, true);
    const stripe = mk('path', { class: 'nf' }, card.g);
    const height = spring(REST, { eps: 0.02, k: 110, c: 14 });
    let drawn = NaN;

    return live(
      stage,
      svg,
      dt => {
        const isMoving = stepS(height, dt);
        if (height.x === drawn) return isMoving;
        drawn = height.x;
        const z = TOP + Math.max(2, drawn);
        const right = CARD.x + CARD.w;
        put(
          card,
          box(P, front, CARD.x, CARD.y, right, CARD.y + CARD.d, z, z + 2, 5, 1)
        );
        stripe.setAttribute(
          'd',
          seg(P(CARD.x, CARD.y + 9, z + 2), P(right, CARD.y + 9, z + 2)) +
            flat(P, CARD.x + 7, CARD.y + 18, CARD.x + 18, CARD.y + 26, z + 2, 2)
        );
        screen.classList.toggle('hi', drawn < TAPPED + 6);
        return isMoving;
      },
      ([px, py]) => {
        const far = Math.hypot(px - 215, py - 170);
        height.t = clamp(far * 0.42 - 12, TAPPED, REST + 10);
      },
      () => (height.t = REST),
      () => {}
    );
  }
  FIGURES.till = { mount, tour: [[215, 165], [340, 80], [215, 170], null] };
}

/* ---------- signpost: three ways to go, and one that's right for you ---------- */
{
  const THICK = 4;
  const REST = 1;
  // Each board: its height, the way it runs, and how far it reaches behind and ahead of the pole.
  const BOARDS = [
    { z: 92, along: 'x', from: -18, to: 44 },
    { z: 66, along: 'y', from: -16, to: 48 },
    { z: 40, along: 'x', from: -14, to: 38 },
  ];
  const TALL = 18;
  const POINT = 11;

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.7, [
      [-34, 34, -5],
      [34, -34, 0],
      [50, 50, -5],
      [0, 0, 122],
    ]);
    put(solid(g), disc(P, front, 0, 0, 34, -5, 0, 1.8));
    put(solid(g), disc(P, front, 0, 0, 10, 0, 5, 1.4));
    put(solid(g), disc(P, front, 0, 0, 2.6, 5, 118, 0.6));

    const boards = BOARDS.map(({ z, along, from, to }) => {
      const at = (reach, side, height) =>
        along === 'x' ? P(reach, side, height) : P(side, reach, height);
      const outline = [
        [from, z],
        [to, z],
        [to + POINT, z + TALL / 2],
        [to, z + TALL],
        [from, z + TALL],
      ];
      const face = side => outline.map(([reach, h]) => at(reach, side, h));
      const part = solid(g);
      const silhouette = hull(face(2.6).concat(face(2.6 + THICK)));
      put(part, {
        sil: poly(
          fillet(
            silhouette,
            silhouette.map(() => 1.6)
          )
        ),
        crease: poly(face(2.6 + THICK)),
      });
      mk(
        'path',
        {
          class: 'nf',
          d:
            seg(
              at(from + 8, 2.6 + THICK, z + 11.5),
              at(to - 6, 2.6 + THICK, z + 11.5)
            ) +
            seg(
              at(from + 8, 2.6 + THICK, z + 6.5),
              at(to - 20, 2.6 + THICK, z + 6.5)
            ),
        },
        part.g
      );
      return { part, middle: P(0, 0, z + TALL / 2)[1] };
    });
    const pick = active =>
      boards.forEach(({ part }, index) => light(part, index === active));
    pick(REST);

    return live(
      stage,
      svg,
      () => false,
      ([, py]) =>
        pick(
          closest(
            boards.map(board => board.middle),
            py
          )
        ),
      () => pick(REST),
      () => {}
    );
  }
  FIGURES.signpost = {
    mount,
    tour: [[200, 90], [200, 150], [200, 200], null],
  };
}

/* ---------- handset: a desk phone, picked up when it rings ---------- */
{
  const SIZE = 116;
  const PHONE = { x: 12, y: 16, w: 92, d: 84 };
  const TOP = 13;
  const HAND = { x: 20, y: 24, w: 20, d: 68 };
  const REST = 3;
  const LIFTED = 40;

  function mount({ stage, svg }) {
    const { P, front, g } = scene(svg, 1.6, [
      [0, SIZE, -5],
      [SIZE, 0, 0],
      [SIZE, SIZE, -5],
      [HAND.x, HAND.y, 70],
    ]);
    put(solid(g), box(P, front, 0, 0, SIZE, SIZE, -5, 0, 12, 1.8));
    const { x, y, w, d } = PHONE;
    put(solid(g), box(P, front, x, y, x + w, y + d, 0, TOP, 10, 2));
    const screen = mk(
      'path',
      { class: 'sil', d: flat(P, x + 38, y + 9, x + w - 9, y + 27, TOP, 3) },
      g
    );
    const keys = [0, 1, 2, 3]
      .flatMap(line => [0, 1, 2].map(column => [column, line]))
      .map(([column, line]) => {
        const left = x + 38 + column * 16;
        const top = y + 34 + line * 11;
        return flat(P, left, top, left + 12, top + 7, TOP, 2.4);
      });
    mk('path', { class: 'nf', d: keys.join('') }, g);
    // The two hollows the handset rests in.
    const hollow = at => flat(P, HAND.x, at, HAND.x + HAND.w, at + 18, TOP, 6);
    mk(
      'path',
      {
        class: 'nf lo',
        d: hollow(HAND.y) + hollow(HAND.y + HAND.d - 18),
      },
      g
    );

    // Two round ends, with the grip on top of them.
    const ends = [solid(g), solid(g)];
    const grip = solid(g);
    [...ends, grip].forEach(part => light(part, true));
    const height = spring(REST, { eps: 0.02, k: 110, c: 13 });
    let drawn = NaN;

    return live(
      stage,
      svg,
      dt => {
        const isMoving = stepS(height, dt);
        if (height.x === drawn) return isMoving;
        drawn = height.x;
        const z = TOP + Math.max(0, drawn);
        const right = HAND.x + HAND.w;
        const bottom = HAND.y + HAND.d;
        put(
          ends[0],
          box(P, front, HAND.x, HAND.y, right, HAND.y + 18, z, z + 9, 6, 1.4)
        );
        put(
          ends[1],
          box(P, front, HAND.x, bottom - 18, right, bottom, z, z + 9, 6, 1.4)
        );
        put(
          grip,
          box(P, front, HAND.x + 2, HAND.y, right - 2, bottom, z + 7, z + 15, 7, 2)
        );
        screen.classList.toggle('hi', drawn > LIFTED / 2);
        return isMoving;
      },
      ([px, py]) => {
        const far = Math.hypot(px - 160, py - 150);
        height.t = clamp(LIFTED + 14 - far * 0.32, REST, LIFTED);
      },
      () => (height.t = REST),
      () => {}
    );
  }
  FIGURES.handset = { mount, tour: [[165, 150], [350, 90], [165, 155], null] };
}
