/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * DevTools asks for the selected component once a second
 * (`createPromiseWhichResolvesInOneSecond`). The browser extension pauses that
 * when the user goes to another tab of the browser, and resumes it when they
 * come back. A return within that second starts another round of requests while
 * the first one still waits for its second to end, and then finds the polling
 * running, so both go on. Each quick look at another tab adds a request per
 * second, until the user selects another component.
 */
import {check, finish, settle, until} from '../../src/devtools-repro.ts';
import {search, start, waitForSelected} from '../../src/devtools-page.ts';

const {React, ReactDOMClient, container, open, bridge, waitForTree} = await start();
const App = () => null;
ReactDOMClient.createRoot(container).render(React.createElement(App));
await waitForTree('App');
const ui = await open();

let requests = 0;
const {send} = bridge;
bridge.send = (event: string, ...payload: Array<unknown>) => {
  if (event === 'inspectElement') requests++;
  return send.call(bridge, event, ...payload);
};
/** The requests while three timers of a second run, one after the other. One round has three or four. */
const count = async (): Promise<number> => {
  requests = 0;
  for (let second = 0; second < 3; second++)
    await new Promise(resolve => setTimeout(resolve, 1000));
  return requests;
};
await search(ui, 'App');
await waitForSelected(ui, 'App');
await until('DevTools asks for the component', () => requests > 0);
const before = await count();
const turn = () => new Promise(resolve => setTimeout(resolve, 0));
requests = 0;
await until('the next second starts', () => requests > 0);
const second = performance.now();
for (let time = 0; time < 3; time++) {
  // The extension sends these two when the user leaves the tab and comes back.
  bridge.emit('pauseElementPolling');
  await turn();
  bridge.emit('resumeElementPolling');
  await turn();
}
check(performance.now() - second < 900, 'the machine is too slow to come back within a second');
const after = await count();
console.log(`requests in three seconds: ${before}, and ${after} after three looks at another tab`);
check(before >= 1 && before <= 4, 'one round of requests is something else');
const isOne = after <= 4;
check(isOne || after >= 7, 'there are not enough requests to tell');
finish(isOne ? 'one round' : 'several', 'one round', 'several', 'several rounds run at once');
