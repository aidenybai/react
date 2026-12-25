// @mutant react-devtools-shared/src/backend/flight/renderer.js :: if (env !== componentInfo.env) { => if (false) {
// @mutant react-devtools-shared/src/backend/flight/renderer.js :: messageMap.set(message, count + 1); => messageMap.set(message, 1);
// @mutant react-devtools-shared/src/backend/flight/renderer.js :: componentLogsEntry.warningsCount++; => componentLogsEntry.errorsCount++;
import {check} from '../../src/World.ts';
import {
  connect,
  createRoot,
  flushSync,
  install,
  React,
  Reconciler,
  world,
} from '../../src/devtools.ts';
import {bindToConsole} from '../../.source/devtools/packages/react-client/src/ReactClientConsoleConfigBrowser.js';

/** One Server Component as two responses of the server have it. */
type Response = 0 | 1;
type Log = 'text' | 'template' | 'warning' | 'other server';

const infos = [0, 1].map(() => ({
  name: 'Article',
  env: 'Server',
  key: null,
  owner: null,
  props: {},
}));
const logs: Record<Log, {method: string; args: ReadonlyArray<unknown>; env: string; text: string}> =
  {
    text: {method: 'error', args: ['plain', 1], env: 'Server', text: 'plain 1'},
    template: {method: 'error', args: ['%s is out', 'x'], env: 'Server', text: 'x is out'},
    warning: {method: 'warn', args: ['old'], env: 'Server', text: 'old'},
    'other server': {method: 'error', args: ['plain', 1], env: 'Edge', text: '[Edge] plain 1'},
  };

const hook = install();
(Reconciler as any).injectIntoDevTools();
let current: unknown = null;
hook.inject({
  version: '19.3.0',
  rendererPackageName: 'client',
  getCurrentComponentInfo: () => current,
});
const devtools = connect(hook);
const [fibers] = [...hook.rendererInterfaces.values()];
const root = createRoot();
devtools.settle();

/** What the server logged for each response, and what the component on the page has of it. */
const logged: Array<ReadonlyArray<Log>> = [[], []];
let page: Response | null = null;
let shown: ReadonlyArray<Log> = [];
let steps = 0;
const canStep = () => steps < 4 && ++steps > 0;

const findArticle = (): number | undefined => {
  for (const [id, element] of devtools.store._idToElement)
    if (element.displayName === 'Article') return id;
  return undefined;
};
const count = (entries: ReadonlyArray<Log>, method: string) => {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    const {text} = logs[entry];
    if (logs[entry].method === method) counts.set(text, (counts.get(text) ?? 0) + 1);
  }
  return JSON.stringify([...counts]);
};

/**
 * React prints again what the server printed, while it reads the component. Errors that are not
 * text are left out: see repros/bugs/devtools-server-log-badge.ts.
 */
export const log = (response: Response, entry: Log) => {
  // One response has every kind of log, and that is enough.
  if (response === 1 && entry !== 'text' && entry !== 'warning') return;
  if (entry !== 'text' && entry !== 'warning' && logged[0].includes(entry)) return;
  // Two of a kind are enough to count.
  if (logged[response].filter(other => other === entry).length === 2) return;
  // A log for the page that isn't shown changes nothing yet, so those come in one order.
  if (response === 0 && page !== 0 && logged[1].length > 0) return;
  // The responses are alike, so the first log is always for the same one.
  if ((response === 1 && page === null && logged[0].length === 0) || !canStep()) return;
  const {method, args, env} = logs[entry];
  current = infos[response];
  (bindToConsole as any)(method, args, env)();
  current = null;
  logged[response] = [...logged[response], entry];
};

const countWarnings = (entries: ReadonlyArray<Log>) =>
  entries.filter(entry => entry === 'warning').length;

/**
 * The page shows a response, and DevTools lists what the server logged for it until now. As many
 * logs with more or fewer warnings are left out: see repros/bugs/devtools-server-log-counts.ts.
 */
export const show = (response: Response) => {
  const next = logged[response];
  if (next.length === shown.length && countWarnings(next) !== countWarnings(shown)) return;
  // The same page with the same logs is nothing new.
  if (page === response && next.length === shown.length) return;
  if (!canStep()) return;
  const element = Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors((React.createElement as any)('p')),
      _debugInfo: {value: [infos[response]]},
    },
  );
  flushSync(() => root.render(element));
  world.settle();
  devtools.settle();
  page = response;
  shown = logged[response];
  const {value} = fibers.inspectElement(1, findArticle(), null, true);
  for (const [method, list] of [
    ['error', value.errors],
    ['warn', value.warnings],
  ])
    check(JSON.stringify(list) === count(shown, method), `${method}: ${JSON.stringify(list)}`);
};

export const leave = () => {
  if (page === null || !canStep()) return;
  flushSync(() => root.render(null));
  world.settle();
  devtools.settle();
  page = null;
  shown = [];
};

/** The button that clears all of them. */
export const clear = () => {
  if (page === null || !canStep()) return;
  devtools.frontendBridge.send('clearErrorsAndWarnings', {rendererID: 1});
  devtools.settle();
  logged[page] = [];
  shown = [];
};

export const showsCounts = () => {
  const id = findArticle();
  if (id === undefined) return page === null;
  const {errorCount, warningCount} = devtools.store.getErrorAndWarningCountForElementID(id);
  const warnings = countWarnings(shown);
  return page !== null && warningCount === warnings && errorCount === shown.length - warnings;
};
