/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// An array that is made in render may change until render ends. Here the component only pushes to
// its own array, and never to the one of its props. The compiler memoizes the empty array alone and
// leaves `push` outside, so the list grows by one item with each such render.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const List = ({names}) => <p>{names.join()}</p>;
  export function Component({custom}) {
    let names = [];
    if (custom) names = custom;
    if (!custom) names.push('default');
    return <List names={names} />;
  }`,
  [{}, {custom: ['mine']}, {}, {custom: ['yours']}, {}],
);
