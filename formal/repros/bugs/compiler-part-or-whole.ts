/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// `node` is an object of this render or a part of it, and the render changes it, as the Rules of
// React allow. The compiler sees that `root` may change, but not `root.child`: it memoizes `child`
// without a dependency, and each render with `isOpen` adds one to the same object.
// `AliasingState.mutate` of InferMutationAliasingRanges.ts reaches `root` by two ways, as `node` and
// as the owner of `node`. It marks `root` as seen by the first way, for a change of `root` alone, and
// skips the second, for a change inside `root`. The same happens for `node = node.next` in a loop.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const Count = ({node}) => <p>{node.count}</p>;
  export function Component({isOpen}) {
    const child = {count: 0};
    const root = {child, count: 0};
    let node = root;
    if (isOpen) node = root.child;
    node.count++;
    return <Count node={node} />;
  }`,
  [{isOpen: true}, {isOpen: false}, {isOpen: true}],
);
