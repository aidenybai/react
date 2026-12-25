// @mutant shared/ReactOwnerStackFrames.js :: stack = stack.slice(29); => ;
// @mutant shared/ReactOwnerStackFrames.js :: idx = stack.lastIndexOf('\n', idx); => ;
// @mutant shared/ReactComponentInfoStack.js :: owner = owner.owner; => owner = null;
// @mutant shared/ConsolePatchingDev.js :: disabledDepth++; => disabledDepth = 1;
import './ConsoleHost.ts';
import {check} from '../../src/World.ts';
import {formatOwnerStack} from '../../.source/isomorphic-dev/packages/shared/ReactOwnerStackFrames.js';
import {getOwnerStackByComponentInfoInDev} from '../../.source/isomorphic-dev/packages/shared/ReactComponentInfoStack.js';
import * as ConsolePatching from '../../.source/isomorphic-dev/packages/shared/ConsolePatchingDev.js';
import prepareStackTrace from '../../.source/isomorphic-dev/packages/shared/DefaultPrepareStackTraceV8.js';

type Engine = 'v8' | 'other';
type Frames = 0 | 1 | 2;

/** The stack of an element: the call of `jsx`, the frames of the user, then the ones of React. */
const makeStack = (engine: Engine, frames: Frames, name: string, isInReact: boolean): any => {
  const at = (frame: string) =>
    engine === 'v8' ? `    at ${frame} (app.js:1:1)` : `${frame}@app.js:1:1`;
  const lines = [at('jsx')];
  for (let index = 0; index < frames; index++) lines.push(at(`${name}${index}`));
  if (isInReact) lines.push(at('Object.react_stack_bottom_frame'), at('renderWithHooks'));
  const header = engine === 'v8' ? 'Error: react-stack-top-frame\n' : '';
  return {stack: header + lines.join('\n')};
};
const userFrames = (engine: Engine, frames: Frames, name: string) =>
  makeStack(engine, frames, name, false)
    .stack.split('\n')
    .slice(engine === 'v8' ? 2 : 1)
    .join('\n');

/** "Only the frames of the app": no `jsx`, nothing of React, and nothing at all from elsewhere. */
export const keepsUserFrames = (engine: Engine, frames: Frames, isInReact: boolean) => {
  const mine = () => 'mine';
  const Errors = Error as any;
  const before = Errors.prepareStackTrace;
  Errors.prepareStackTrace = mine;
  const stack = formatOwnerStack(makeStack(engine, frames, 'App', isInReact));
  const isBack = Errors.prepareStackTrace === mine;
  Errors.prepareStackTrace = before;
  check(isBack, 'The `prepareStackTrace` of the app is back');
  check(stack === (isInReact ? userFrames(engine, frames, 'App') : ''), stack);
};

/** The stacks of the owners follow each other, the nearest first. */
export const joinsOwners = (engine: Engine, first: 1 | 2, second: 1 | 2, isTwice: boolean) => {
  const root = {name: 'Root', debugStack: makeStack(engine, 1, 'Main', true)};
  const middle = {name: 'Middle', owner: root, debugStack: makeStack(engine, second, 'Root', true)};
  const inner = {
    name: 'Inner',
    owner: middle,
    debugStack: makeStack(engine, first, 'Middle', true),
  };
  const stack = getOwnerStackByComponentInfoInDev((isTwice ? inner : middle) as any);
  const expected = isTwice
    ? `\n${userFrames(engine, first, 'Middle')}\n${userFrames(engine, second, 'Root')}`
    : `\n${userFrames(engine, second, 'Root')}`;
  check(stack === expected, stack);
};

/** The format of V8, whatever the app sets. */
export const formatsAsV8Does = (name: '' | 'TypeError', message: '' | 'text', frames: Frames) => {
  const sites = Array.from({length: frames}, (_, index) => ({
    toString: () => `f${index} (a.js:1:1)`,
  }));
  const stack = prepareStackTrace({name, message} as any, sites as any);
  const lines = sites.map(site => `\n    at ${site}`).join('');
  check(stack === `${name || 'Error'}: ${message}${lines}`, stack);
};

const methods = ['log', 'info', 'warn', 'error', 'group', 'groupCollapsed', 'groupEnd'] as const;
const calls: Array<string> = [];
const own: any = {};
for (const method of methods) {
  own[method] = () => void calls.push(method);
  (console as any)[method] = own[method];
}
let depth = 0;

/** React runs a component again without its logs, also while it does so already. */
export const disable = () => {
  if (depth === 3) return;
  depth++;
  ConsolePatching.disableLogs();
};

export const enable = () => {
  if (depth === 0) return;
  depth--;
  ConsolePatching.reenableLogs();
};

export const logs = () => {
  calls.length = 0;
  for (const method of methods) (console as any)[method]('text');
  const count = calls.length;
  calls.length = 0;
  check(count === (depth === 0 ? methods.length : 0), 'A log of the second run');
};

export const givesTheConsoleBack = () =>
  depth > 0 || methods.every(method => (console as any)[method] === own[method]);
