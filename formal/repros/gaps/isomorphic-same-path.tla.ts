/**
 * "tla-ts can't tell the modules .../one/value.js and .../two/value.js apart, as
 * both hash to the module key": two packages have a file at the same path. Two
 * builds of one package can't be in one check, such as to compare them.
 *
 * Workaround: a check for each build, with laws from a shared file.
 */
import * as one from './isomorphic-files/one/value.js';
import * as two from './isomorphic-files/two/value.js';

let sum = 0;

export const go = () => {
  sum = one.value + two.value;
};

export const isSum = () => sum === 0 || sum === 3;
