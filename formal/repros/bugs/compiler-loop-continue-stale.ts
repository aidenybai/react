/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// A memoized value is computed again when something that it reads changes. Here every step is
// skipped, so `selected` keeps the value from before the loop. The compiler memoizes the loop with
// `isPaused` as its only dependency, and after a change of `fallback` the component shows the old one.
// #36732 fixed this for a `for...of` loop, where the published package still has it. An `if` around the
// assignment does the same in every loop and in both builds, and #37224 reports it for two `if`s.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const Selected = ({item}) => <p>{item.id}</p>;
  export function Component({fallback, isPaused}) {
    let selected = {id: fallback};
    for (let step = 0; step < 3; step++) {
      if (isPaused) continue;
      selected = {id: step};
    }
    return <Selected item={selected} />;
  }`,
  [
    {fallback: 'first', isPaused: true},
    {fallback: 'second', isPaused: true},
  ],
);
