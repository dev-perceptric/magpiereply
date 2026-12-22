// The line drawings on the site. base.js loads this when the first one is about to be seen.
import HL from './hairline.js';
import { FIGURES as MAGPIE } from './magpie.js';
import { FIGURES as OCELOT } from './ocelot.js';

const FIGURES = { ...MAGPIE, ...OCELOT };

// Draws one figure into its box. play() and rest() start and stop the movement it makes by itself.
export function draw(stage) {
  HL.inject(document);
  const figure = FIGURES[stage.dataset.hairline];
  const svg = HL.mk(
    'svg',
    { viewBox: '0 0 400 320', focusable: 'false' },
    stage
  );
  const { set } = figure.mount({ stage, svg }, figure.value);
  let tour = null;
  return {
    set,
    play: () => {
      tour ??= HL.tour(stage, figure.tour);
    },
    rest: () => {
      tour?.stop();
      tour = null;
    },
  };
}
