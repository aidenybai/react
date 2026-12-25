/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// A group for rows without a name, made in render and changed only there, as the Rules of React
// allow. The second row changes it through `group`, which the first row set to it. The compiler
// reads the loop once from top to bottom: `group.count++` comes before `group = other`, so it
// doesn't see that the loop may change `other`. It memoizes `other` and the text without a
// dependency, and the page never shows the count.
// `AliasingState.mutate` of InferMutationAliasingRanges.ts skips an edge when `when >= index`, also
// in a loop, where the edge of one step comes before the mutation of the next.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const Count = ({group}) => <p>{group.count}</p>;
  export function Component({rows}) {
    const other = {count: 0};
    let group = null;
    for (const row of rows) {
      if (group) group.count++;
      group = row.isNamed ? null : other;
    }
    return <Count group={other} />;
  }`,
  [{rows: [{}, {isNamed: true}]}, {rows: [{}, {}, {}, {}]}],
);
