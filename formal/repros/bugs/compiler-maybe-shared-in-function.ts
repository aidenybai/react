/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// A function that is made in render may change an array of this render, as long as render calls it.
// Here it is only called when the array is new, and never when it is the one of the props. The
// compiler takes a function whose array may be a prop for one that changes nothing. It memoizes the
// empty array alone and leaves the call outside, so the array grows by one item with each render.
// `CreateFunction` in InferMutationAliasingEffects.ts only counts what is `Mutable` or `Context` as
// something that the function may change, and not what is `MaybeFrozen`.
// Nothing in the issues of react/react is about a change that is lost. The merged pull requests 33984
// and 35140 let the compiler take a change of a `MaybeFrozen` value without an error.
import {compare} from '../../src/compiler.ts';

compare(
  `
  export function Component({title, custom}) {
    const names = custom ?? [];
    const add = name => { names.push(name); };
    if (!custom) add('default');
    return <p>{title}: {names.length}</p>;
  }`,
  [{title: 'one'}, {title: 'two'}, {title: 'three'}],
);
