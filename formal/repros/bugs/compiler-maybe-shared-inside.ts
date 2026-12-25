/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// An array that is made in render may change until render ends, also when a function gets it inside of
// another object. Here only the array of this render changes, and never the one of the props. For a
// value that is a prop or a new array, the compiler writes down that `row` has it, but not that a
// change of `row` may change it. It memoizes the empty array alone and leaves the call outside, so
// the list grows by one item with each such render.
// `applyEffect` of InferMutationAliasingEffects.ts makes an `ImmutableCapture` of a `Capture` from a
// value that is `MaybeFrozen`. compiler-maybe-shared-array.ts is a change without a step between.
// Nothing in the issues of react/react is about a change that is lost. The merged pull requests 33984
// and 35140 let the compiler take a change of a `MaybeFrozen` value without an error.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const List = ({names}) => <p>{names.join()}</p>;
  const addDefault = row => { row.names.push('default'); };
  export function Component({custom}) {
    let names = [];
    if (custom) names = custom;
    const row = {names};
    if (!custom) addDefault(row);
    return <List names={names} />;
  }`,
  [{}, {custom: ['mine']}, {}, {custom: ['yours']}, {}],
);
