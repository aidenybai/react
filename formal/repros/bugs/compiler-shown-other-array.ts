/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// Render may change an array until it shows it. Here it shows one of two arrays, and then changes the
// other. The compiler takes both for shown and drops the change without an error: it memoizes `done`
// as an empty array and its list with it, so the page keeps the first name.
// `InferenceState.freeze` of InferMutationAliasingEffects.ts marks each value that `first` may be as
// `Frozen`, and not as `MaybeFrozen`.
// Nothing in the issues of react/react is about a change that is lost. The merged pull requests 33984
// and 35140 let the compiler take a change of a `MaybeFrozen` value without an error.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const List = ({names}) => <p>{names.join()}</p>;
  const add = (names, name) => { names.push(name); };
  export function Component({isDone, name}) {
    const open = [];
    const done = [];
    const first = isDone ? done : open;
    const list = <List names={first} />;
    if (!isDone) add(done, name);
    return <>{list}<List names={done} /></>;
  }`,
  [{name: 'one'}, {name: 'two'}, {name: 'three'}],
);
