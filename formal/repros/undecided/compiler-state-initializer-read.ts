/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
// React calls the initializer of `useState` in the first render only, so this component never reads
// `user.name` again. The compiled component reads it in each render to compare the dependencies of
// the function, and throws when `user` becomes null. The source says "Assume arguments to all hooks
// are safe to invoke" (getAssumedInvokedFunctions), which is right for the first render only.
// https://github.com/react/react/issues/35762 reports it for other closures.
import {compare} from '../../src/compiler.ts';

compare(
  `
  import {useState} from 'react';
  export function Component({user}) {
    const [name] = useState(() => user.name);
    return <p>{name}</p>;
  }`,
  [{user: {name: 'Ada'}}, {user: null}],
);
