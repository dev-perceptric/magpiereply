// Every line drawing, by name. HairlineFigure.vue loads this when the first one is on screen.
import { FIGURES as MAGPIE } from './magpie.js';
import { FIGURES as OCELOT } from './ocelot.js';

export const FIGURES = { ...MAGPIE, ...OCELOT };
