/* eslint-disable */
// Copied unchanged from website/assets/figures/ocelot.js.
// Six drawings made for Ocelot, on the same engine: bubbles, chairs, domino, reader, bell and faders.
// Each mount() draws once and returns { set, destroy }.
import HL from './hairline.js';
import { box, disc, live, panel } from './parts.js';

const { Cam, circ, clamp, facing, fillet, fit, hull, lerp, mk, open } = HL;
const { place, poly, proj, put, rad, ringAt, rrect, run, seg, solid } = HL;
const { spring, stepS, tdone, tset, tval, tween, unproj } = HL;

export const FIGURES = {};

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

{
  /** Chairs: a long table with its chairs tucked in, but for one: the open seat. The chair under the pointer rolls out. */
  const N = 4,
    L = 152,
    PITCH = 38,
    SEAT = 24,
    REST = 2;
  function mount({ stage, svg }, value) {
    const C = Cam(45, 0.5, 1.5);
    fit(
      C,
      [
        [-8, -26, 0],
        [L + 8, 98, 0],
        [L, -20, 46],
        [0, 98, 0],
        [0, -26, 46],
      ],
      200,
      166
    );
    const P = proj(C),
      front = facing(C),
      g = mk('g', {}, svg);
    let out = value,
      act = -1;
    const cx = i => 19 + i * PITCH;
    const chair = parent => ({ g: mk('g', {}, parent), p: [] });
    const make = parent => {
      const c = chair(parent);
      for (let k = 0; k < 4; k++) c.p.push(solid(c.g));
      return c;
    };
    const draw = (c, x, y, back) => {
      put(c.p[0], disc(P, front, x, y, 8.5, 0, 2, 1.2));
      put(
        c.p[1],
        box(P, front, x - 1.8, y - 1.8, x + 1.8, y + 1.8, 2, 15, 1.7, 0.7)
      );
      put(
        c.p[2],
        box(P, front, x - 12, y - 11, x + 12, y + 11, 15, 19.5, 6, 1.6)
      );
      const b = panel(
        P,
        x - 11,
        x + 11,
        23,
        46,
        back ? y - 12 : y + 9,
        back ? y - 9 : y + 12,
        6
      );
      put(c.p[3], b);
    };
    for (let i = 0; i < N; i++) draw(make(g), cx(i), -13, true);
    for (const x of [26, L - 26]) {
      put(solid(g), box(P, front, x - 9, 10, x + 9, 34, 0, 2, 3, 1));
      put(solid(g), box(P, front, x - 3, 18, x + 3, 26, 2, 25, 2, 0.9));
    }
    put(solid(g), box(P, front, 0, 0, L, 44, 25, 29, 9, 1.8));
    for (let i = 0; i < N; i++) {
      put(
        solid(g),
        box(P, front, cx(i) - 9, 24, cx(i) + 9, 37, 29, 29.9, 1.4, 1)
      );
      mk(
        'path',
        {
          class: 'nf lo',
          d: [28, 31, 34]
            .map(y =>
              seg(P(cx(i) - 6, y, 29.9), P(cx(i) + (y === 34 ? 1 : 6), y, 29.9))
            )
            .join(''),
        },
        g
      );
    }
    const near = Array.from({ length: N }, (_, i) => ({
      c: make(g),
      t: tween(i === REST ? out : 0),
      was: NaN,
    }));
    const aim = () => {
      const now = performance.now(),
        a = act < 0 ? REST : act;
      near.forEach((n, i) => {
        tset(n.t, i === a ? out : 0, now, Math.abs(i - a) * 45);
        n.c.p[2].sil.classList.toggle('hi', i === a);
        n.c.p[3].sil.classList.toggle('hi', i === a);
      });
    };
    aim();
    return live(
      stage,
      svg,
      (_dt, now) => {
        let m = false;
        near.forEach((n, i) => {
          const v = tval(n.t, now);
          if (v !== n.was) {
            n.was = v;
            draw(n.c, cx(i), 57 + v, false);
          }
          if (!tdone(n.t, now)) m = true;
        });
        return m;
      },
      p => {
        const i = clamp(
          Math.floor(unproj(C, p[0], p[1], SEAT)[0] / PITCH),
          0,
          N - 1
        );
        if (i !== act) {
          act = i;
          aim();
        }
      },
      () => {
        act = -1;
        aim();
      },
      v => {
        out = v;
        aim();
      }
    );
  }
  FIGURES.chairs = {
    mount,
    value: 24,
    tour: [[120, 160], [240, 230], [160, 190], null],
  };
}

{
  /** Domino: a row of nine. The pointer sets how far the fall has run: one small push does the rest. */
  const N = 9,
    G = 14,
    T = 4.4,
    H = 36,
    DEEP = 24,
    FLAT = 71;
  function mount({ stage, svg }, value) {
    const C = Cam(45, 0.5, 1.9);
    fit(
      C,
      [
        [-12, -10, -4],
        [168, DEEP + 10, -4],
        [168, -10, 0],
        [-12, DEEP + 10, 0],
        [0, 0, H],
      ],
      200,
      168
    );
    const P = proj(C),
      front = facing(C),
      g = mk('g', {}, svg),
      row = mk('g', {});
    let wave = value,
      over = false,
      order = '';
    put(solid(g), box(P, front, -12, -10, 168, DEEP + 10, -4, 0, 9, 2));
    g.appendChild(row);
    const items = Array.from({ length: N }, () => {
      const el = solid(row);
      return {
        el,
        face: mk('path', { class: 'nf' }, el.g),
        pips: [0, 1, 2].map(() =>
          mk('circle', { r: 1.9, class: 'dot m' }, el.g)
        ),
        was: NaN,
      };
    });
    const f = spring(3.6, { eps: 0.004 });
    const smooth = u => {
      const s = clamp(u, 0, 1);
      return s * s * (3 - 2 * s);
    };
    const o = fillet(
        [
          [0, 0],
          [T, 0],
          [T, H],
          [0, H],
        ],
        [0.8, 0.8, 1.4, 1.4],
        3
      ),
      inr = fillet(
        [
          [1.2, 1.4],
          [T - 1.2, 1.4],
          [T - 1.2, H - 1.4],
          [1.2, H - 1.4],
        ],
        [0.5, 0.5, 0.5, 0.5],
        2
      );
    return live(
      stage,
      svg,
      dt => {
        const m = stepS(f, dt),
          th = items.map(
            (_, i) => (i === N - 1 ? 86 : FLAT) * smooth((f.x - i) / wave)
          );
        items.forEach((d, i) => {
          if (th[i] === d.was) return;
          d.was = th[i];
          const s = Math.sin(rad(th[i])),
            c = Math.cos(rad(th[i])),
            at = (u, y, v) =>
              P(i * G + T + (u - T) * c + v * s, y, v * c - (u - T) * s),
            up = th[i] < 50;
          d.el.sil.setAttribute(
            'd',
            poly(
              hull(
                o
                  .map(([u, v]) => at(u, 0, v))
                  .concat(o.map(([u, v]) => at(u, DEEP, v)))
              )
            )
          );
          d.el.cr.setAttribute('d', poly(inr.map(([u, v]) => at(u, DEEP, v))));
          d.face.setAttribute(
            'd',
            up
              ? seg(at(T, 4, H / 2), at(T, DEEP - 4, H / 2))
              : seg(at(0, 3, H - 3), at(0, DEEP - 3, H - 3))
          );
          d.pips.forEach((e, k) => {
            const lone = k === 0;
            place(
              e,
              at(
                T,
                lone ? DEEP / 2 : k === 1 ? 7 : DEEP - 7,
                lone ? H * 0.75 : H * 0.25
              )
            );
            e.classList.toggle('off', !up);
            e.setAttribute('r', up ? 1.9 : 0);
          });
        });
        const down = th.filter(v => v > 50.8).length,
          seq = items.map((_, i) => (i < down ? down - 1 - i : i)),
          sig = seq.join();
        if (sig !== order) {
          order = sig;
          seq.forEach(i => row.appendChild(items[i].el.g));
        }
        const lead = clamp(Math.round(f.t - 1), 0, N - 1);
        items.forEach((d, i) => d.el.sil.classList.toggle('hi', i === lead));

        return m;
      },
      p => {
        over = true;
        f.t = clamp(unproj(C, p[0], p[1], 10)[0] / G + 1, 0, N + 3);
      },
      () => {
        over = false;
        f.t = 3.6;
      },
      v => {
        wave = v;
      }
    );
  }
  FIGURES.domino = {
    mount,
    value: 3,
    tour: [[120, 120], [200, 170], [320, 240], null],
  };
}

{
  /** Reader: a job post on a desk, and a reading bar that travels down it. The words worth keeping rise out of the page as the bar passes. */
  const W = 112,
    D = 132,
    TOP = 3,
    LINES = [
      [[8, 62, 1]],
      [
        [8, 40],
        [45, 70],
      ],
      [
        [8, 30],
        [35, 58, 1],
        [63, 102],
      ],
      [[8, 90]],
      [
        [8, 22],
        [27, 66],
        [71, 100, 1],
      ],
      [[8, 78]],
      [
        [8, 34, 1],
        [39, 96],
      ],
      [
        [8, 54],
        [59, 86, 1],
      ],
      [[8, 46]],
    ];
  const Y = i => 14 + i * 13;
  function mount({ stage, svg }, value) {
    const C = Cam(45, 0.5, 1.68);
    fit(
      C,
      [
        [-9, -4, -3],
        [W + 9, D + 4, -3],
        [W + 9, -4, 0],
        [-9, D + 4, 0],
        [-9, 0, 46],
      ],
      200,
      164
    );
    const P = proj(C),
      front = facing(C),
      g = mk('g', {}, svg);
    let R = value,
      over = false;
    put(solid(g), box(P, front, -4, -4, W + 4, D + 4, -3, 0, 6, 1.6));
    put(solid(g), box(P, front, 0, 0, W, D, 0, TOP, 4, 1.4));
    const rows = LINES.map((parts, i) => {
      const row = mk('g', {}, g);
      return {
        row,
        bits: parts.map(([a, b, key]) => ({
          a,
          b,
          key,
          y: Y(i),
          sp: spring(0, { eps: 0.03 }),
          el: solid(row),
          was: -1,
        })),
      };
    });
    const beam = mk('path', { class: 'nf dash' }),
      gate = mk('g', {}, g),
      posts = [solid(gate), solid(gate), solid(gate)];
    const bar = spring(Y(2) + 2, { eps: 0.03 });
    let slot = -1,
      drawn = NaN;
    gate.before(beam);
    const all = rows.flatMap(r => r.bits),
      keys = all.filter(b => b.key);
    return live(
      stage,
      svg,
      dt => {
        let m = stepS(bar, dt);
        for (const b of all) {
          const d = Math.abs(b.y - bar.t);
          b.sp.t = b.key ? 24 * clamp(1 - d / R, 0, 1) + 3.4 : 1.1;
          if (stepS(b.sp, dt)) m = true;
          if (b.sp.x === b.was) continue;
          b.was = b.sp.x;
          put(
            b.el,
            box(
              P,
              front,
              b.a,
              b.y - (b.key ? 4.4 : 2.2),
              b.b,
              b.y + (b.key ? 4.4 : 2.2),
              TOP,
              TOP + Math.max(0.6, b.sp.x),
              b.key ? 3 : 2,
              b.key ? 1.2 : 0.8
            )
          );
        }
        if (bar.x !== drawn) {
          drawn = bar.x;
          const y = bar.x,
            k = rows.filter((_, i) => Y(i) < y).length;
          put(
            posts[0],
            box(P, front, -9, y - 2.4, -4.4, y + 2.4, 0, 38, 1.6, 0.8)
          );
          put(
            posts[1],
            box(P, front, W + 4.4, y - 2.4, W + 9, y + 2.4, 0, 38, 1.6, 0.8)
          );
          put(
            posts[2],
            box(P, front, -9, y - 3.4, W + 9, y + 3.4, 38, 45, 2.4, 1.1)
          );
          beam.setAttribute('d', seg(P(2, y, TOP), P(W - 2, y, TOP)));
          if (k !== slot) {
            slot = k;
            if (k) rows[k - 1].row.after(beam, gate);
            else rows[0].row.before(beam, gate);
          }
          const best = keys.reduce((a, b) =>
            Math.abs(b.y - bar.t) < Math.abs(a.y - bar.t) ? b : a
          );
          keys.forEach(b => b.el.sil.classList.toggle('hi', b === best));
        }
        return m;
      },
      p => {
        over = true;
        bar.t = clamp(unproj(C, p[0], p[1], TOP)[1], 6, D - 6);
      },
      () => {
        over = false;
        bar.t = Y(2) + 2;
      },
      v => {
        R = v;
      }
    );
  }
  FIGURES.reader = {
    mount,
    value: 26,
    tour: [[262, 100], [196, 140], [140, 190], null],
  };
}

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

{
  /** Faders: a small desk of six sliding filters. The one under the pointer follows it, and its neighbours lean the same way. */
  const N = 6,
    PITCH = 19,
    W = N * PITCH + 10,
    D = 96,
    REST = [30, 62, 40, 70, 52, 26];
  function mount({ stage, svg }, value) {
    const C = Cam(45, 0.5, 1.74);
    fit(
      C,
      [
        [0, 0, -6],
        [W, D, -6],
        [W, 0, 0],
        [0, D, 0],
        [0, 0, 24],
      ],
      200,
      164
    );
    const P = proj(C),
      front = facing(C),
      g = mk('g', {}, svg);
    let share = value,
      act = -1;
    const X = i => 14.5 + i * PITCH;
    put(solid(g), box(P, front, 0, 0, W, D, -6, 6, 9, 2));
    for (let i = 0; i < N; i++) {
      mk(
        'path',
        {
          class: 'nf',
          d: poly(ringAt(P, rrect(X(i) - 1.7, 12, X(i) + 1.7, D - 12, 1.7), 6)),
        },
        g
      );
      mk(
        'path',
        {
          class: 'nf lo',
          d: [18, 33, 48, 63, 78]
            .map(y => seg(P(X(i) + 5, y, 6), P(X(i) + 8, y, 6)))
            .join(''),
        },
        g
      );
    }
    const k = REST.map(y => ({
      sp: spring(y, { eps: 0.02 }),
      el: solid(g),
      was: NaN,
    }));
    k.forEach(q => {
      q.line = mk('path', { class: 'nf' }, q.el.g);
    });
    const mark = () => {
      const a = act < 0 ? 3 : act;
      k.forEach((q, i) => {
        q.el.sil.classList.toggle('hi', i === a);
        q.line.classList.toggle('hi', i === a);
      });
    };
    mark();
    return live(
      stage,
      svg,
      dt => {
        let m = false;
        k.forEach((q, i) => {
          if (stepS(q.sp, dt)) m = true;
          if (q.sp.x === q.was) return;
          const y = (q.was = q.sp.x);
          put(
            q.el,
            box(P, front, X(i) - 6, y - 9, X(i) + 6, y + 9, 7, 17, 3, 1.4)
          );
          q.line.setAttribute('d', seg(P(X(i) - 4, y, 17), P(X(i) + 4, y, 17)));
        });
        return m;
      },
      p => {
        const q = unproj(C, p[0], p[1], 6),
          y = clamp(q[1], 21, D - 21);
        act = clamp(Math.floor((q[0] - 5) / PITCH), 0, N - 1);
        k.forEach((e, i) => {
          const d = Math.abs(i - act);
          e.sp.t = d ? lerp(REST[i], y, share / d ** 1.5) : y;
        });
        mark();
      },
      () => {
        act = -1;
        k.forEach((e, i) => {
          e.sp.t = REST[i];
        });
        mark();
      },
      v => {
        share = v;
      }
    );
  }
  FIGURES.faders = {
    mount,
    value: 0.45,
    tour: [[150, 130], [200, 190], [280, 170], null],
  };
}
