/* eslint-disable no-inner-declarations, no-nested-ternary, one-var, no-unused-vars */
// The setup wizard's line drawings, copied from website/assets/figures. Each mount() draws once and returns { set, destroy }.
// World space: +x runs down to the right, +y down to the left, z up. Draw from the far corner to the near one.
import HL from './hairline.js';
import { box, closest, disc, live } from './parts.js';

const {
  Cam,
  circ,
  clamp,
  facing,
  fillet,
  fit,
  hull,
  lerp,
  mk,
  open,
  place,
  poly,
  proj,
  put,
  rad,
  ringAt,
  run,
  seg,
  solid,
  spring,
  stepS,
} = HL;

export const FIGURES = {};

const scene = (svg, scale, corners, cy = 166) => {
  const C = Cam(45, 0.5, scale);
  fit(C, corners, 200, cy);
  return { C, P: proj(C), front: facing(C), g: mk('g', {}, svg) };
};
const light = (part, isOn) => part.sil.classList.toggle('hi', isOn);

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

/* ---------- bubbles: a customer asks, and Magpie answers ---------- */
{
  /** Bubbles: a question and its answer. As the pointer nears, the answer slides out from behind the question. */
  const W = 78,
    H = 46;
  const shape = flip => {
    const t = flip
      ? [
          [W - 26, 10],
          [W - 12, 0],
          [W - 12, 10],
        ]
      : [
          [12, 10],
          [12, 0],
          [26, 10],
        ];
    return fillet(
      [[0, 10], ...t, [W, 10], [W, 10 + H], [0, 10 + H]],
      [8, 1.4, 1.4, 1.4, 8, 8, 8],
      5
    );
  };
  function mount({ stage, svg }, value) {
    const C = Cam(45, 0.5, 1.82);
    fit(
      C,
      [
        [-14, -18, -4],
        [104, 46, -4],
        [104, -18, 0],
        [-14, 46, 0],
        [0, 0, 82],
      ],
      200,
      164
    );
    const P = proj(C),
      front = facing(C),
      g = mk('g', {}, svg);
    let far = value,
      over = false;
    put(solid(g), box(P, front, -14, -18, 104, 46, -4, 0, 12, 2));
    const make = () => {
      const b = mk('g', {}, g);
      return {
        back: mk('path', { class: 'sil' }, b),
        face: mk('path', { class: 'sil' }, b),
        ln: mk('path', { class: 'nf' }, b),
        g: b,
      };
    };
    const ans = make(),
      ask = make(),
      s = spring(0.28, { eps: 0.002 }),
      dots = [0, 1, 2].map(() => mk('circle', { r: 4, class: 'dot m' }, ask.g));
    const A = shape(true),
      Q = shape(false);
    let was = NaN;
    const put2 = (o, pts, x, y, z) => {
      o.back.setAttribute(
        'd',
        poly(pts.map(([u, v]) => P(u + x, y - 6, v + z)))
      );
      o.face.setAttribute('d', poly(pts.map(([u, v]) => P(u + x, y, v + z))));
    };
    return live(
      stage,
      svg,
      dt => {
        const m = stepS(s, dt);
        if (s.x !== was) {
          was = s.x;
          const x = lerp(4, 24, s.x),
            z = lerp(2, far, s.x);
          put2(ans, A, x, 2, z);
          ans.ln.setAttribute(
            'd',
            [46, 38, 30]
              .map((v, k) =>
                seg(P(x + 12, 2, v + z), P(x + [64, 58, 40][k], 2, v + z))
              )
              .join('')
          );
          put2(ask, Q, -4 - 4 * s.x, 28, 2);
          dots.forEach((d, k) => {
            place(d, P(-4 - 4 * s.x + 24 + k * 15, 28, 35));
            d.classList.toggle('m', k !== Math.round(s.x * 2));
          });
          ans.face.classList.toggle('hi', true);
        }
        return m;
      },
      p => {
        over = true;
        s.t = clamp(
          1.15 - Math.hypot(p[0] - 200, (p[1] - 160) * 1.2) / 190,
          0.1,
          1
        );
      },
      () => {
        over = false;
        s.t = 0.28;
      },
      v => {
        far = v;
        was = NaN;
      }
    );
  }
  FIGURES.bubbles = {
    mount,
    value: 24,
    tour: [[90, 80], [200, 160], [300, 220], null],
  };
}

/* ---------- bell: rings once everything is on ---------- */
{
  /** Bell: a counter bell. The nearer the pointer, the further its button sinks and the wider its rings travel. */
  const R = 36;
  function mount({ stage, svg }, value) {
    const C = Cam(45, 0.5, 1.92);
    fit(
      C,
      [
        [-70, 70, 0],
        [70, -70, 0],
        [62, 62, 0],
        [0, 0, 62],
        [-62, -62, 0],
      ],
      200,
      166
    );
    const P = proj(C),
      front = facing(C),
      g = mk('g', {}, svg);
    let wide = value,
      over = false,
      was = NaN;
    const waves = [0, 1, 2].map(k =>
      mk('path', { class: k ? 'nf lo' : 'nf' }, g)
    );
    put(solid(g), disc(P, front, 0, 0, 44, 0, 6, 1.8));
    const dome = Array.from({ length: 13 }, (_, k) => {
      const a = rad(k * 6.4);
      return ringAt(P, circ(R * Math.cos(a), 48), 8 + 30 * Math.sin(a));
    });
    mk('path', { class: 'sil hi', d: poly(hull(dome.flat())) }, g);
    mk(
      'path',
      { class: 'nf', d: open(ringAt(P, run(circ(R - 0.6, 64), front), 12)) },
      g
    );
    mk(
      'path',
      {
        class: 'nf lo',
        d: open(
          Array.from({ length: 12 }, (_, k) => {
            const a = rad(18 + k * 4.6),
              t = rad(148);
            return P(
              R * 0.93 * Math.cos(a) * Math.cos(t),
              R * 0.93 * Math.cos(a) * Math.sin(t),
              8 + 28 * Math.sin(a)
            );
          })
        ),
      },
      g
    );
    const stem = solid(g),
      cap = solid(g),
      s = spring(0.22, { eps: 0.002 });
    return live(
      stage,
      svg,
      dt => {
        const m = stepS(s, dt);
        if (s.x !== was) {
          was = s.x;
          const d = 7 * clamp(s.x, 0, 1);
          put(stem, disc(P, front, 0, 0, 3.2, 37, 48 - d, 0.8));
          put(cap, disc(P, front, 0, 0, 8.5, 47 - d, 52 - d, 1.5));
          waves.forEach((w, k) =>
            w.setAttribute(
              'd',
              poly(
                ringAt(
                  P,
                  circ(48 + (k + 1) * lerp(3, wide, clamp(s.x, 0, 1.1)), 72),
                  0
                )
              )
            )
          );
        }
        return m;
      },
      p => {
        over = true;
        s.t = clamp(
          1.2 - Math.hypot(p[0] - 200, (p[1] - 110) * 1.2) / 150,
          0,
          1
        );
      },
      () => {
        over = false;
        s.t = 0.22;
      },
      v => {
        wide = v;
        was = NaN;
      }
    );
  }
  FIGURES.bell = {
    mount,
    value: 13,
    tour: [[90, 60], [200, 110], [320, 240], null],
  };
}
