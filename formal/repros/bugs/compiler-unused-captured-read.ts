/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// The component works, and only ESLint's rule for unused variables has something to say about it. The
// compiler moves `total` with its declaration into the memo block that has the early return. It drops
// `last`, which nothing uses, but keeps the read as `total;` after the block, where no `total` is
// declared: each render throws `ReferenceError: total is not defined`.
// `collectTemporariesSidemap` of PropagateScopeDependenciesHIR.ts sees the read as a temporary, so
// nothing asks the block to give `total` to the code after it.
// https://github.com/react/react/issues/37540 is the same for a read with `?.`.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const log = read => {};
  export function Component({count, isEmpty}) {
    let total = count;
    total += 1;
    if (isEmpty) return <p>empty</p>;
    log(() => total);
    const last = total;
    return <p>{count}</p>;
  }`,
  [{count: 1}, {count: 2}],
);
