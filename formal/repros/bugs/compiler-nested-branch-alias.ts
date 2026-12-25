/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// Each render makes two arrays and pushes into one of them, which the Rules of React allow. When two
// nested branches pick the array, the compiler doesn't see that `target` may be `done`. It memoizes
// `done` alone, `push` changes the array of an earlier render, and the page keeps the first name.
// `AliasingState.mutate` of InferMutationAliasingRanges.ts reaches the inner phi through `open` first
// and marks it as seen, so it doesn't go on to `done`.
import {compare} from '../../src/compiler.ts';

compare(
  `
  export function Component({item, isKnown}) {
    const open = [];
    const done = [];
    let target = open;
    if (isKnown) {
      if (item.isDone) target = done;
    }
    target.push(item.name);
    return <p>{done.join()}</p>;
  }`,
  [
    {isKnown: true, item: {isDone: true, name: 'one'}},
    {isKnown: true, item: {isDone: true, name: 'two'}},
  ],
);
