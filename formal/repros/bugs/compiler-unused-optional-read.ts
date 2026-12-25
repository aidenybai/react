/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// An optional read whose result isn't used still belongs to the code that declares its object. The
// compiler moves the declaration of `labels` into the memo block of `last` and leaves `labels?.[0]`
// outside, so the compiled component throws `ReferenceError: labels is not defined`.
// The published package is older and doesn't have it. Known: https://github.com/react/react/issues/37540
import {compare} from '../../src/compiler.ts';

compare(
  `
  const NAMES = {first: 1};
  export function Component({last, labels}) {
    for (const name in NAMES) last = {name};
    const unused = [<b />, labels?.[0]];
    return <p>{last.name}</p>;
  }`,
  [{last: {name: 'none'}, labels: ['one']}],
);
