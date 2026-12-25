/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// `tail.next = tail = {...}` appends to a linked list: the old `tail` gets the new one as `next`.
// The compiler drops the first value of `tail`, so the compiled component throws
// "Cannot set properties of undefined".
// The closed issue 38136 of react/react has the same cause: the right side runs before the target. The
// pull requests 38139 and 38151 are about that order, and this one still happens.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const List = ({head}) => {
    const values = [];
    for (let node = head.next; node; node = node.next) values.push(node.value);
    return <p>{values.join()}</p>;
  };
  export function Component({values}) {
    const head = {};
    let tail = head;
    for (const value of values) tail.next = tail = {value};
    return <List head={head} />;
  }`,
  [{values: [1, 2]}, {values: [3]}],
);
