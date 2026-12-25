// @mutant react-devtools-shared/src/hook.js :: method === 'error' || method === 'warn'); => method === 'error');
// @mutant react-devtools-shared/src/hook.js :: unpatchConsoleCallbacks.length = 0; => void 0;
// @mutant react-devtools-shared/src/backend/utils/formatWithStyles.js :: Number.isInteger(elem) ? '%i' : '%f'; => '%i';
import {check} from '../../src/World.ts';
import {terminal} from '../../src/devtools-globals.ts';
import {installHook} from '../../.source/devtools/packages/react-devtools-shared/src/hook.js';
import formatWithStyles from '../../.source/devtools/packages/react-devtools-shared/src/backend/utils/formatWithStyles.js';

type Method = 'error' | 'warn' | 'trace' | 'log' | 'info' | 'group' | 'groupCollapsed';
type Message = 'plain' | 'template' | 'two' | 'none';
/** What the user wants to see of the second render of Strict Mode. */
type Second = 'dimmed' | 'same' | 'hidden';

const methods = ['error', 'warn', 'trace', 'log', 'info', 'group', 'groupCollapsed'] as const;
const messages: Record<Message, ReadonlyArray<unknown>> = {
  plain: ['text'],
  template: ['count %s', 'x'],
  two: ['text', {a: 1}],
  none: [],
};
const plain = Object.fromEntries(methods.map(method => [method, (console as any)[method]]));

const install = (second: Second, showsCounts: boolean) => {
  Object.assign(console, plain);
  const hook = installHook({}, [], undefined) as any;
  hook.settings = {
    appendComponentStack: false,
    breakOnConsoleErrors: false,
    showInlineWarningsAndErrors: showsCounts,
    hideConsoleLogsInStrictMode: second === 'hidden',
    disableSecondConsoleLogDimmingInStrictMode: second === 'same',
  };
  const counted: Array<string> = [];
  hook.rendererInterfaces.set(1, {
    onErrorOrWarning: (type: string, args: ReadonlyArray<unknown>) => {
      counted.push(`${type} ${args.join()}`);
    },
    getComponentStack: null,
  });
  return {hook, counted};
};

const print = (method: Method, args: ReadonlyArray<unknown>) => {
  terminal.lines.length = 0;
  terminal.isRecording = true;
  (console as any)[method](...args);
  terminal.isRecording = false;
  return terminal.lines.slice();
};

const isUnchanged = (
  lines: ReturnType<typeof print>,
  method: Method,
  args: ReadonlyArray<unknown>,
) =>
  lines.length === 1 &&
  lines[0].method === method &&
  lines[0].args.length === args.length &&
  lines[0].args.every((arg, index) => arg === args[index]);

/**
 * What the page logs reaches the console as it is, except in the second render of Strict Mode.
 * Nothing at all is dimmed as "undefined": see repros/bugs/devtools-empty-log.ts.
 */
export const printsEverything = (method: Method, message: Message, second: Second) => {
  const {hook} = install(second, true);
  const args = messages[message];
  check(isUnchanged(print(method, args), method, args), `${method} of ${message} changed`);
  hook.setStrictMode(1, true);
  const lines = print(method, args);
  hook.setStrictMode(1, false);
  if (second === 'hidden') check(lines.length === 0, `${method} is not hidden`);
  if (second === 'same') check(isUnchanged(lines, method, args), `${method} changed`);
  if (second === 'dimmed') {
    check(lines.length === 1 && lines[0].method === method, `${method} is gone`);
    const [style, ...rest] = lines[0].args as Array<any>;
    check(style.startsWith('\x1b[2;38;2;124;124;124m'), `${method} is not dim`);
    const text = message === 'template' ? 'count x' : args[0];
    check(args.length === 0 || rest[0] === text, `${message} says ${rest[0]}`);
    if (message === 'two') check(rest[1] === args[1], 'the object is another one');
  }
  check(isUnchanged(print(method, args), method, args), `${method} stays changed`);
};

/** Strict Mode in the middle of Strict Mode ends with the outer one. */
export const endsStrictMode = (method: Method, times: 1 | 2 | 3) => {
  const {hook} = install('dimmed', true);
  for (let time = 0; time < times; time++) hook.setStrictMode(1, true);
  hook.setStrictMode(1, false);
  check(isUnchanged(print(method, ['text']), method, ['text']), `${method} stays changed`);
  hook.setStrictMode(1, true);
  check(!isUnchanged(print(method, ['text']), method, ['text']), `${method} is not dim again`);
};

/** Each error and warning is counted once, in the order of the page. */
export const countsErrors = (first: Method, second: Method, showsCounts: boolean) => {
  const {counted} = install('dimmed', showsCounts);
  print(first, messages.template);
  print(second, messages.plain);
  const expected = [
    [first, 'count %s,x'],
    [second, 'text'],
  ].filter(([method]) => showsCounts && (method === 'error' || method === 'warn'));
  check(
    counted.join(';') === expected.map(entry => entry.join(' ')).join(';'),
    `${first} and ${second} count as ${counted.join(';')}`,
  );
};

type Value =
  | 'text'
  | 'integer'
  | 'float'
  | 'object'
  | 'boolean'
  | 'style'
  | 'specifier'
  | 'escaped';

const values: Record<Value, unknown> = {
  text: 'text',
  integer: 3,
  float: 2.5,
  object: {a: 1},
  boolean: true,
  style: '%cstyled',
  specifier: 'a %s',
  escaped: '100%%c',
};

/** A style goes to the front, unless the page has its own, and each value keeps its format. */
export const addsStyles = (first: Value, second: Value) => {
  const args = [values[first], values[second]];
  const styled = formatWithStyles(args, 'color: gray') as ReadonlyArray<any>;
  if (first === 'style') {
    check(styled === args, 'the style of the page changed');
    return;
  }
  const [template, style, ...rest] = styled;
  check(style === 'color: gray' && template.startsWith('%c'), `no style in ${template}`);
  if (first === 'specifier') {
    check(template === '%ca %s' && rest.length === 1 && rest[0] === args[1], template);
    return;
  }
  const getSpecifier = (value: Value) =>
    (({integer: '%i', float: '%f', object: '%o'} as Partial<Record<Value, string>>)[value] ?? '%s');
  check(template === `%c${getSpecifier(first)} ${getSpecifier(second)}`, template);
  check(
    rest.length === 2 && rest.every((value, index) => value === args[index]),
    'a value is lost',
  );
};
