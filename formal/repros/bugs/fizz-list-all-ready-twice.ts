// `onAllReady` "fires when all rendering is complete" (react.dev, renderToPipeableStream). For a
// SuspenseList with `revealOrder="together"` and one row that waits it runs twice, if nothing was read
// before the data came.
// `finishedTask` keeps `allPendingTasks` above zero in the other places that unblock a row, so that
// "a nested finishedTask can't observe 0 and call completeAll", but not where it calls
// `tryToResolveTogetherRow`.
// SuspenseList is experimental. `react@experimental` exports this type as `unstable_SuspenseList`.
import {createElement as h, Suspense, use} from 'react';
import {renderToPipeableStream} from 'react-dom/server';

const SuspenseList: any = Symbol.for('react.suspense_list');
const data = new Promise<string>(resolve => setTimeout(() => resolve('row'), 10));
const Row = () => h('p', null, use(data));
let calls = 0;
renderToPipeableStream(
  h(SuspenseList, {revealOrder: 'together'}, h(Suspense, {fallback: 'wait'}, h(Row))),
  {onAllReady: () => void calls++},
);
await new Promise(resolve => setTimeout(resolve, 100));
console.log(`onAllReady ran ${calls} times`);
process.exit(calls === 1 ? 0 : 1);
