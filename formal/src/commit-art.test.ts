/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The transforms of `host/ArtMode.js` against those of the package `art`:
 * `node --test src/commit-art.test.ts`.
 */
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';
import {Transform} from '../host/ArtMode.js';

const RealTransform: any = createRequire(import.meta.url)('art/core/transform.js');
const values = [undefined, 0, 1, -3, 2.5];
const angles = [0, 90, 180, -45, 30];
const calls: ReadonlyArray<readonly [string, ...Array<unknown>]> = [
  ...values.flatMap(x => values.map(y => ['move', x, y] as const)),
  ...angles.flatMap(angle => values.map(at => ['rotate', angle, at, at] as const)),
  ...[1, 2, -1].flatMap(x => [undefined, 1, 3].map(y => ['scale', x, y, 5, 7] as const)),
  ['transform', {xx: 1, yx: 2, xy: 3, yy: 4, x: 5, y: 6}],
  ['transform', 1, 2, 3, 4, 5, 6],
  ['transform', 1, 2, 3, 4],
  ['transformTo', 1, 0, 0, 1, 0, 0],
  ['transformTo', {xx: 2, yx: 0, xy: 0, yy: 2, x: 1, y: 1}],
];
const read = ({xx, yx, xy, yy, x, y}: any) => [xx, yx, xy, yy, x, y];

test('any two calls lead to the same matrix', () => {
  for (const first of calls) {
    for (const second of calls) {
      const [ours, real]: [any, any] = [new Transform(), new RealTransform()];
      for (const [name, ...args] of [first, second]) {
        ours[name](...args);
        real[name](...args);
      }
      assert.deepEqual(read(ours), read(real), JSON.stringify([first, second]));
    }
  }
});
