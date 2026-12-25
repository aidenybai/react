/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// `object.key++` makes a number of the value: `'1'` becomes 2. The compiler writes
// `object.key = object.key + 1`, which makes the string `'11'`.
// Reported in https://github.com/react/react/issues/38147, which was closed as not planned.
import {compare} from '../../src/compiler.ts';

compare(
  `
  export function Component({page}) {
    const query = {page};
    query.page++;
    return <a href={'?page=' + query.page}>Next</a>;
  }`,
  [{page: '1'}],
);
