/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// A variable of a loop may have any name. When it is called `t0`, a name that the compiler gives
// to its own variables, the compiled loop is `for (let t0$0 = 0; t0$0 < count; t0++)`: the update
// keeps the old name, which is now the props object, and the loop never ends.
import {compare} from '../../src/compiler.ts';

compare(
  `
  export function Component({count}) {
    const dots = [];
    for (let t0 = 0; t0 < count; t0++) {
      if (dots.length > 100) throw new Error('The loop does not end');
      dots.push(<i key={t0}>.</i>);
    }
    return <p>{dots}</p>;
  }`,
  [{count: 1}, {count: 3}],
);
