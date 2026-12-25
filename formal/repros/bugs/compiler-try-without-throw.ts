/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// Code after `try` runs when the block doesn't throw. When nothing in the block can throw and the
// `catch` has a branch, the compiler drops everything after the statement, and the component
// renders nothing, without an error.
// Reported in https://github.com/react/react/issues/38141.
import {compare} from '../../src/compiler.ts';

compare(
  `
  export function Component({onError}) {
    const isLoggingOn = false;
    try {
      if (isLoggingOn) console.log('render');
    } catch (error) {
      if (onError) onError(error);
    }
    return <p>Hello</p>;
  }`,
  [{}],
);
