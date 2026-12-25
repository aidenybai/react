// @mutant react-devtools-shared/src/utils.js :: if (!(attribute in next)) { => if (attribute in next) {
// @mutant react-devtools-shared/src/devtools/views/utils.js :: '(^' + => '(' +
// @mutant react-devtools-shared/src/backend/utils/formatConsoleArguments.js :: template += parseInt(arg, 10).toString(); => template += parseFloat(arg).toString();
import {check} from '../../src/World.ts';
import {storage} from '../../src/devtools-globals.ts';
import {isSame} from '../../src/devtools-values.ts';
import {
  formatConsoleArguments,
  formatConsoleArgumentsToSingleString,
  gt,
  gte,
} from '../../.source/devtools/packages/react-devtools-shared/src/backend/utils/index.js';
import {
  smartParse,
  smartStringify,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/utils.js';
import {
  alphaSortEntries,
  createRegExp,
  truncateText,
} from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/utils.js';
import {
  alphaSortKeys,
  getSavedComponentFilters,
  getWrappedDisplayName,
  parseElementDisplayNameFromBackend,
  setSavedComponentFilters,
  shallowDiffers,
  unionOfTwoArrays,
} from '../../.source/devtools/packages/react-devtools-shared/src/utils.js';

type Name = 'App' | 'use_x' | '$' | 'A.B';
type Wrapper = 'Memo' | 'ForwardRef' | 'withRouter';

/** The names of HOCs become badges, from the outside in, and the rest is the name. */
export const splitsWrappers = (
  name: Name,
  outer: Wrapper | 'none',
  inner: Wrapper | 'none',
  isCompiled: boolean,
) => {
  const wrappers = [outer, inner].filter(wrapper => wrapper !== 'none');
  const wrapped = wrappers.reduceRight((text, wrapper) => `${wrapper}(${text})`, name as string);
  const {formattedDisplayName, hocDisplayNames, compiledWithForget} = (
    parseElementDisplayNameFromBackend as any
  )(isCompiled ? `Forget(${wrapped})` : wrapped, 5);
  check(formattedDisplayName === name, `${wrapped} is shown as ${formattedDisplayName}`);
  check(isSame(hocDisplayNames ?? [], wrappers), `${wrapped} has the badges ${hocDisplayNames}`);
  check(compiledWithForget === isCompiled, `${wrapped} is compiled: ${compiledWithForget}`);
};

export const namesWrappers = (name: 'App' | '', wrapper: Wrapper) => {
  const inner = Object.defineProperty(() => null, 'name', {value: name});
  const shown = (getWrappedDisplayName as any)(null, inner, wrapper, 'Anonymous');
  check(
    shown === `${wrapper}(${name === '' ? 'Anonymous' : name})`,
    `${wrapper} of ${name}: ${shown}`,
  );
};

type Value =
  | 'null'
  | 'true'
  | '-1.5'
  | '"a"'
  | '""'
  | '[1,{"b":null}]'
  | 'NaN'
  | 'Infinity'
  | '-Infinity'
  | 'undefined';

/** The text in an editable field stands for the value that it came from. */
export const editsTheSameValue = (text: Value) => {
  const value = (smartParse as any)(text);
  check(
    (smartStringify as any)(value) === text,
    `${text} becomes ${(smartStringify as any)(value)}`,
  );
};

/** With a double quote inside it doesn't parse: see repros/bugs/devtools-edit-quotes.ts. */
export const takesSingleQuotes = (text: '' | 'a' | 'a b' | '1') => {
  check(
    (smartParse as any)(`'${text}'`) === text,
    `'${text}' is ${(smartParse as any)(`'${text}'`)}`,
  );
};

type Item = 1 | 2;
/** 0 stands for no property. */
type Optional = 0 | Item;

export const findsDifferences = (a: Optional, b: Optional, c: Optional, d: Optional) => {
  const create = (x: Optional, y: Optional) => ({
    ...(x === 0 ? null : {x}),
    ...(y === 0 ? null : {y}),
  });
  const differs = (shallowDiffers as any)(create(a, b), create(c, d));
  check(differs === (a !== c || b !== d), `${a}, ${b} and ${c}, ${d} differ: ${differs}`);
};

export const unites = (a: Item, b: Item, c: Item, d: Item) => {
  if (a === b || c === d) return;
  const first = [a, b];
  const union = (unionOfTwoArrays as any)(first, [c, d]);
  check(isSame(union, [...new Set([a, b, c, d])]), `union is ${union}`);
  check(first.length === 2, 'the first list changed');
};

type Sorted = '1' | '2' | '10' | 'a' | '_';

/**
 * Indexes come first, in the order of numbers. The comparison isn't symmetric for
 * a name that sorts before the digits, such as '$a' or '01', so those are left out.
 */
export const sortsEntries = (a: Sorted, b: Sorted, c: Sorted) => {
  if (a === b || b === c || a === c) return;
  const sort = (keys: Array<string>) =>
    keys
      .map(key => [key, null])
      .sort(alphaSortEntries as any)
      .map(([key]) => key);
  const sorted = sort([a, b, c]);
  check(isSame(sort([c, a, b]), sorted), `${sorted} depends on the order`);
  const isIndex = (key: string | null) => String(Number(key)) === key;
  const numbers = sorted.filter(isIndex);
  check(isSame(sorted.slice(0, numbers.length), numbers), `${sorted}: indexes are not first`);
  check(
    numbers.every((key, index) => index === 0 || Number(numbers[index - 1]) < Number(key)),
    `${sorted}: indexes are out of order`,
  );
};

export const sortsKeys = (a: 'a' | 'b', b: 'a' | 'b' | 'c') => {
  const order = (alphaSortKeys as any)(a, b);
  check(a === b || order > 0 === a > b, `${a} and ${b}: ${order}`);
};

/** `createRegExp`: "'item' should match 'Item' and 'ListItem', but not 'InviteMom'". */
export const searchesWords = (
  query: 'item' | 'Item' | 'ITEM' | 'i' | '.' | '$x',
  name: 'Item' | 'ListItem' | 'item' | 'InviteMom' | 'Totem' | 'A.B' | '$x',
) => {
  const isFound = (createRegExp as any)(query).test(name);
  const starts = [...name].flatMap((char, index) =>
    index === 0 || char.toLowerCase() !== char || char.toLowerCase() === char.toUpperCase()
      ? [index]
      : [],
  );
  const expected = starts.some(start =>
    name.slice(start).toLowerCase().startsWith(query.toLowerCase()),
  );
  check(isFound === expected, `${query} finds ${name}: ${isFound}`);
};

export const searchesPatterns = (
  query: '/^A/' | '/^a' | '/b$/' | '/(/' | '/[/',
  name: 'App' | 'Bob',
) => {
  const isFound = (createRegExp as any)(query).test(name);
  const expected = name === 'App' ? query.startsWith('/^') : query === '/b$/';
  check(isFound === expected, `${query} finds ${name}: ${isFound}`);
};

export const truncates = (size: 0 | 1 | 5 | 6 | 7 | 20, limit: 4 | 5 | 6) => {
  const text = 'abcdefghijklmnopqrstuvwxyz'.slice(0, size);
  const short = (truncateText as any)(text, limit);
  if (size <= limit) check(short === text, `${text} was cut to ${short}`);
  const [start, end] = short.split('…');
  check(text.startsWith(start) && text.endsWith(end ?? ''), `${text} became ${short}`);
};

type Template = '%s' | '%d' | '%i' | '%f' | 'plain' | '%s and %s' | '%d%%' | '%s %d %s' | '100%';
type Argument = 'text' | '3' | '2.5';

/** The text that a console prints, by https://console.spec.whatwg.org/#formatter. */
const format = (template: string, ...args: Array<string>): string => {
  const rest = [...args];
  const text = template.replace(/%[sd%]/g, specifier => {
    if (specifier === '%%') return '%';
    if (rest.length === 0) return specifier;
    const arg = rest.shift()!;
    return specifier === '%d' ? String(Number.parseInt(arg, 10)) : arg;
  });
  return [text, ...rest].join(' ');
};

/** An inlined message prints as the console prints the original. */
export const inlinesArguments = (template: Template, a: Argument, b: Argument | 'none') => {
  const args = b === 'none' ? [a] : [a, b];
  const printed = format(template, ...args);
  const inlined = (formatConsoleArguments as any)(template, ...args);
  const [message, ...rest] = inlined;
  check(
    !/%[sdif]/.test(message) || rest.length === 0,
    `${template} left ${message} with arguments`,
  );
  const count = (template.match(/%[sdif]/g) ?? []).length;
  if (count > args.length || template.includes('%i') || template.includes('%f')) return;
  if (template.includes('%d') && [a, b].includes('text')) return;
  check(
    [message.replace('%%', '%'), ...rest].join(' ') === printed,
    `${inlined} instead of ${printed}`,
  );
  const single = (formatConsoleArgumentsToSingleString as any)(template, ...args);
  check(single === printed, `${single} instead of ${printed}`);
};

type Version =
  | '16.9.0'
  | '16.10.0'
  | '17.0.0-rc.1'
  | '17.0.0'
  | '19.3.0-canary-0572957b-20261221'
  | '19.3.0';

export const ordersVersions = (a: Version, b: Version) => {
  const order = [
    '16.9.0',
    '16.10.0',
    '17.0.0-rc.1',
    '17.0.0',
    '19.3.0-canary-0572957b-20261221',
    '19.3.0',
  ];
  const isLater = order.indexOf(a) > order.indexOf(b);
  check((gt as any)(a, b) === isLater, `${a} > ${b}`);
  check((gte as any)(a, b) === (isLater || a === b), `${a} >= ${b}`);
};

type Filter = 1 | 2 | 3 | 4 | 5 | 6;

/** Filters survive a restart, but those for a location or a slice can't. */
export const savesFilters = (a: Filter, b: Filter) => {
  const filters = [a, b].map(type => ({type, value: 'x', isEnabled: true}));
  (setSavedComponentFilters as any)(filters);
  const saved = (getSavedComponentFilters as any)();
  storage.clear();
  const LOCATION = 3;
  const SLICE = 6;
  const expected = filters.filter(({type}) => type !== LOCATION && type !== SLICE);
  check(isSame(saved, expected), `saved ${JSON.stringify(saved)}`);
};
