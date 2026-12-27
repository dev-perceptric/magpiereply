// Pieces the drawings share, on top of the Hairline engine (hairline.js, MIT).
import HL from './hairline.js';

const { circ, disposer, hull, pointer, poly, prism, register, rings, rrect } =
  HL;

// A box with rounded corners, standing from z0 to z1.
export function box(P, front, x0, y0, x1, y1, z0, z1, radius = 2, bevel = 1) {
  const [outer, inner] = rings(x0, y0, x1, y1, radius, bevel);
  return prism(P, front, outer, inner, z0, z1);
}

const moved = (ring, x, y) =>
  ring.map(point => ({ ...point, u: point.u + x, v: point.v + y }));

// A round slab centered on x, y.
export function disc(P, front, x, y, radius, z0, z1, bevel = 1) {
  const outer = moved(circ(radius, 40), x, y);
  const inner = moved(circ(radius - bevel, 40), x, y);
  return prism(P, front, outer, inner, z0, z1);
}

// An upright rounded card, from y0 to y1, with its face toward the viewer.
export function panel(P, x0, x1, z0, z1, y0, y1, radius) {
  const outer = rrect(x0, z0, x1, z1, radius, 5);
  const inner = rrect(
    x0 + 1.6,
    z0 + 1.6,
    x1 - 1.6,
    z1 - 1.6,
    Math.max(0.4, radius - 1.6),
    5
  );
  const at = y => outer.map(q => P(q.u, y, q.v));
  return {
    sil: poly(hull(at(y0).concat(at(y1)))),
    crease: poly(inner.map(q => P(q.u, y1, q.v))),
  };
}

// Joins the frame loop and follows the pointer. Everything is cleaned up by destroy().
export function live(stage, svg, tick, move, leave, set) {
  const bag = disposer();
  const board = register(stage, tick);
  bag.add(board.unregister);
  bag.add(
    pointer(stage, {
      move: point => {
        move(point);
        board.wake();
      },
      leave: () => {
        leave();
        board.wake();
      },
    })
  );
  bag.add(() => svg.replaceChildren());
  return {
    set: (...values) => {
      set(...values);
      board.wake();
    },
    destroy: bag.dispose,
  };
}

// The item in a list whose value is closest to a number.
export const closest = (values, target) =>
  values.reduce(
    (best, value, index) =>
      Math.abs(value - target) < Math.abs(values[best] - target) ? index : best,
    0
  );
