/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// Two branches that each return under a constant condition, and code after them that reads a variable
// one of them assigns, follow the Rules of React. The compiler gives up on the component with an
// internal invariant, "Expected phis to be non-empty", so with `panicThreshold: 'critical_errors'` the
// build stops. EliminateRedundantPhi.ts meets the phi of a block that no branch reaches any more.
// https://github.com/react/react/pull/33725 fixed a near case ("Fix for consecutive DCE'd branches
// with phis"), so this is hardly wanted, but React promises no more than to skip the component.
import {source, published, load} from '../../src/compiler.ts';

const text = `
  export function Component({text}) {
    let shown = text;
    if (text) {
      if (true) return <p>{shown}</p>;
    } else {
      shown = 'none';
      if (true) return <p>empty</p>;
    }
    return <b>{shown}</b>;
  }`;
for (const build of [published, source!]) {
  const {errors} = load(text, build);
  console.log(`${build.name}:`, errors.length === 0 ? 'compiles' : errors);
  if (errors.length > 0) process.exitCode = 1;
}
