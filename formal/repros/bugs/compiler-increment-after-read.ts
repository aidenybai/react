/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// The props of an element are read from left to right, so `from` is the value before the increment.
// The compiler moves `next++` before the element, but reads `next` for `from` after it.
// https://github.com/react/react/issues/35205 is about `object.count++`, where the old value is lost.
import {compare} from '../../src/compiler.ts';

compare(
  `
  export function Component({first}) {
    let next = first;
    return <p title={next}>{'to ' + next++}</p>;
  }`,
  [{first: 1}],
);
