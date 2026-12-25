/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// The compiler has to keep the code of a component that it can't compile, and it does here. But the
// reason is an internal invariant, so with `panicThreshold: 'critical_errors'` the build stops for
// a component that follows the Rules of React.
// https://github.com/react/react/issues/38145 reports it.
import {source, published, load} from '../../src/compiler.ts';

const text = `
  export function Component({text}) {
    let shown = text;
    try {
      const copy = text;
      shown = 'none';
    } catch {}
    return <p>{shown}</p>;
  }`;
for (const build of [published, source!]) {
  const {errors} = load(text, build);
  console.log(`${build.name}:`, errors.length === 0 ? 'compiles' : errors);
  process.exitCode = errors.length === 0 ? 0 : 1;
}
