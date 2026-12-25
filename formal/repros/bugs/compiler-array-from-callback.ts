/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// The function of `Array.from` gets the items of the array, and may change them while the component that
// made them renders. For `rows.map` the compiler knows that. For `Array.from` it doesn't: it memoizes
// `rows` without a dependency, the change goes to the rows of the first render, and the page keeps
// showing the first selection.
// `TYPED_GLOBALS` of Globals.ts has `ConditionallyMutateIterator` for the first argument, which is no
// change for an array, and nothing that says that the items go to the function.
// The merged pull request 32522 of react/react added this signature. No issue is about it.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const List = ({rows}) => <p>{rows.map(row => row.id + (row.isOn ? '!' : '')).join(' ')}</p>;
  export function Component({selected}) {
    const rows = [{id: 1}, {id: 2}];
    Array.from(rows, row => {
      row.isOn = row.id === selected;
    });
    return <List rows={rows} />;
  }`,
  [{selected: 1}, {selected: 2}],
);
