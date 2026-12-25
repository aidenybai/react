/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// An assignment has a value, which may be an argument. When the variable is a primitive and the call
// is memoized, the compiled component throws `ReferenceError: t1 is not defined`: the memo block
// depends on the result of the assignment, for which no variable is declared.
// https://github.com/react/react/issues/38905 has the same error for an assignment in an array.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const format = value => [value];
  export function Component({page}) {
    const label = format((page = page + 1));
    return <p>{label} of {page}</p>;
  }`,
  [{page: 1}, {page: 1}, {page: 2}],
);
