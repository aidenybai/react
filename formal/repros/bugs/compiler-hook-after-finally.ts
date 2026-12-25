/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// https://react.dev/reference/rules/rules-of-hooks says "Do not call Hooks after a conditional `return`
// statement", and `react-hooks/rules-of-hooks` reports `useEffect` below when the `finally` goes away or
// is a `catch`. With the `finally` it says nothing, and the component throws "Rendered fewer hooks than
// expected" when `user` goes away. The segment after a `finally` that both the `return` and an error
// lead to is one of `thrownSegments`, and `countPathsToEnd` of RulesOfHooks.ts counts no path to those,
// so the early return is lost.
// The rule comes from the source of this commit. ESLint 9 with eslint-plugin-react-hooks 7 of npm does
// the same. No issue of react/react and no test of the rule has a `finally`.
import {getNames} from '../../src/rules-of-hooks.ts';

const getText = (end: string) => `
  function Component({user}) {
    try {
      if (!user) return null;
      load(user);
    } ${end} {
      log();
    }
    useEffect(() => {});
  }`;
const [withCatch, withFinally] = ['catch', 'finally'].map(end => getNames(getText(end)));
console.log('reports after try and catch:', withCatch);
console.log('reports after try and finally:', withFinally);
process.exitCode = withFinally.includes('useEffect') ? 0 : 1;
