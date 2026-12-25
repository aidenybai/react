/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// Render may change an object that it made, also through an array that has it. After `Array.of(total)`
// the compiler doesn't know that a change of an item may change `total`. It memoizes `total` without a
// dependency, so the page keeps the first sum. With `[total]` it renders the right one.
// `TYPED_GLOBALS` of Globals.ts says that `Array.of` only reads its arguments, and not that the array
// captures them. The open issue 38704 of react/react and its pull request 38705 are about `at`, `find`,
// `pop` and `get`, which have the same effect, and don't change `Array.of`.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const Row = ({row}) => <p>{row.name}: {row.sum}</p>;
  export function Component({amount}) {
    const total = {name: 'total', sum: 0};
    const rows = Array.of(total);
    for (const row of rows) row.sum += amount;
    return <Row row={total} />;
  }`,
  [{amount: 1}, {amount: 2}, {amount: 3}],
);
