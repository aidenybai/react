/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * DevTools can save a profile and load it again, for example to compare two. The component that
 * is selected belongs to the old profile, but stays selected when both have a root of the same
 * id, which is what most pages have: `ProfilerContext.js` clears the selection for another root
 * only ("Clear selections when starting a new profiling session" is what a recording does).
 * The Profiler then shows the name from the old profile with the times of another component.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {start} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, open, window} = await start();
ReactDOMClient.createRoot(container).render(React.createElement(() => null));
await settle();
(globalThis as any).FileReader = window.FileReader;
const ui = await open();
const tab: any = await until('the tab of the Profiler', () =>
  ui.querySelector('[data-testname="TabBarButton-profiler"] input, input[value="profiler"]'),
);
tab.click();
await settle();

const ROOT = 1;
const COMPONENT = 2;
/** What "Save profile" writes for one commit of a page with one component. */
const createProfile = (name: string, duration: number) => {
  const node = {hocDisplayNames: null, key: null, compiledWithForget: false};
  return {
    version: 5,
    dataForRoots: [
      {
        rootID: ROOT,
        displayName: name,
        commitData: [
          {
            changeDescriptions: null,
            duration,
            effectDuration: 0,
            fiberActualDurations: [
              [ROOT, duration],
              [COMPONENT, duration],
            ],
            fiberSelfDurations: [
              [ROOT, 0],
              [COMPONENT, duration],
            ],
            passiveEffectDuration: 0,
            priorityLevel: null,
            timestamp: 0,
            updaters: null,
          },
        ],
        initialTreeBaseDurations: [
          [ROOT, duration],
          [COMPONENT, duration],
        ],
        operations: [[1, ROOT, 0]],
        snapshots: [
          [ROOT, {...node, id: ROOT, children: [COMPONENT], displayName: null, type: 11}],
          [COMPONENT, {...node, id: COMPONENT, children: [], displayName: name, type: 5}],
        ],
      },
    ],
  };
};
const load = async (name: string, duration: number) => {
  const input: any = await until('the field for a file', () => ui.querySelector('[type="file"]'));
  const file = new window.File([JSON.stringify(createProfile(name, duration))], 'profile.json');
  Object.defineProperty(input, 'files', {configurable: true, value: [file]});
  input.dispatchEvent(new window.Event('change', {bubbles: true}));
  await until(`the profile of ${name}`, () => ui.textContent.includes(`${name} (`));
  await settle();
};
await load('Header', 100);
const bar: any = await until('the bar of the component', () =>
  [...ui.querySelectorAll('[class*="Content"] g')].find(item => /^Header/.test(item.textContent)),
);
bar.querySelector('rect').dispatchEvent(new window.MouseEvent('click', {bubbles: true}));
await settle();
const show = (): string =>
  ui.querySelector('[class^="RightColumn"]').textContent.replace(/Tag Rendered at: 0s for /, ' ');
check(show() === 'Header 100ms', `the selected component is ${show()}`);
await load('Menu', 200);
console.log(`Header is selected, which took 100ms. With the profile of Menu it says "${show()}"`);
finish(
  /^Header/.test(show()) ? show() : 'nothing is selected',
  'nothing is selected',
  'Header 200ms',
  'the name comes from the old profile',
);
