/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// A component that adds to a variable which a function captures should render as written: the
// compiler promises to keep what code that follows the Rules of React does. When the function is
// memoized, the compiled component throws `ReferenceError: count is not defined`: the variable
// moves into the memo block, and an unused read of it, `count;`, stays outside.
import {compare} from '../../src/compiler.ts';

compare(
  `
  function Total({getCount}) {
    return <p>{getCount()} items</p>;
  }
  export function Component({items}) {
    let count = 0;
    const getCount = () => count;
    count += items.length;
    return <Total getCount={getCount} />;
  }`,
  [{items: ['a']}, {items: ['a', 'b']}],
);
