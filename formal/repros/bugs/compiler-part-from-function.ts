/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// Render may change an object that it made, also when a function of the component gives it back as a part
// of its argument. The compiler doesn't see that a change of what `take` returns may change `first`. It
// memoizes `first` without a dependency, so the page keeps the first size.
// `inferMutationAliasingRanges` of InferMutationAliasingRanges.ts makes an `Alias` of each argument that
// the result may come from, and a change of an alias doesn't go on to what the argument has inside. It
// would with `CreateFrom`. Only a function that changes something of the component gets these effects.
// The open issue 38704 of react/react has the same for `at`, `find`, `pop` and `get`, and its pull
// request 38705 changes the types of those only.
import {compare} from '../../src/compiler.ts';

compare(
  `
  const Box = ({box}) => <p>{box.name}: {box.size}</p>;
  export function Component({size}) {
    const first = {name: 'first', size: 0};
    const group = {name: 'all', first};
    const used = [];
    const take = own => {
      used.push(own.name);
      return own.first;
    };
    take(group).size = size;
    return <Box box={first} />;
  }`,
  [{size: 1}, {size: 2}],
);
