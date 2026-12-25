/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

// https://react.dev/reference/rules/rules-of-hooks says "Do not call Hooks after a conditional `return`
// statement", and `react-hooks/rules-of-hooks` reports `useEffect` below after a `for...of` loop. After
// a `for` loop with an update it says nothing, though the component returns early when there is an item.
// No pass comes to `index++`, so its segment has no way in. `countPathsFromStart` of RulesOfHooks.ts
// takes each segment without one for a start of the component and counts a path too many, which makes
// up for the path that misses the hook. A hook in such a loop is missed as well.
// The rule comes from the source of this commit. ESLint 9 with eslint-plugin-react-hooks 7 of npm does
// the same. https://github.com/react/react/issues/38438 is about hooks that never run, not this one.
import {getNames} from '../../src/rules-of-hooks.ts';

const getText = (head: string) => `
  function Component({items}) {
    for (${head}) {
      return null;
    }
    useEffect(() => {});
  }`;
const right = getNames(getText('const item of items'));
const wrong = getNames(getText('let index = 0; index < items.length; index++'));
console.log('reports after for...of:', right);
console.log('reports after for:', wrong);
process.exitCode = wrong.includes('useEffect') ? 0 : 1;
