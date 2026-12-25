// @mutant react-devtools-shared/src/hooks/SourceMapConsumer.js :: currentSection.offsetColumn0 <= column0) => currentSection.offsetColumn0 < column0)
// @mutant react-devtools-shared/src/hooks/getHookNameForLocation.js :: if (location.column > endColumn && end == null) { => if (false) {
// @mutant react-devtools-shared/src/hooks/getHookNameForLocation.js :: if (foundLineNumber !== location.line) { => if (false) {
import {check} from '../../src/World.ts';
import '../../src/devtools-globals.ts';
import SourceMapConsumer from '../../.source/devtools/packages/react-devtools-shared/src/hooks/SourceMapConsumer.js';
import {getHookNameForLocation} from '../../.source/devtools/packages/react-devtools-shared/src/hooks/getHookNameForLocation.js';
import {symbolicateSource} from '../../.source/devtools/packages/react-devtools-shared/src/symbolicateSource.js';

/** tla-ts leaves out `URL`. This one knows the addresses of `followsComments`. */
class Address {
  readonly href: string;
  constructor(address: string, base: string) {
    const [origin] = base.match(/^https:\/\/[^/]+/)!;
    if (address.startsWith('https://')) this.href = address;
    else if (address.startsWith('/')) this.href = origin + address;
    else this.href = base.slice(0, base.lastIndexOf('/') + 1) + address.replace('./', '');
  }
  toString() {
    return this.href;
  }
}
Object.defineProperty(globalThis, 'URL', {configurable: true, writable: true, value: Address});

type Small = 0 | 1 | 2 | 3;

/**
 * One line of generated code, with segments at the columns 0, 2, 4 and 6 that come from
 * the lines 1 to 4 of app.js: AAAA is column 0, and EACA is two columns and one line on.
 */
const basic = {
  version: 3,
  sources: ['app.js'],
  sourcesContent: ['text'],
  names: [],
  mappings: 'AAAA,EACA,EACA,EACA',
};

/**
 * A place belongs to the last segment before it. The search never finds the last segment of a
 * line, so those places are left out: https://github.com/react/react/pull/38238 is open.
 */
export const findsOriginals = (column: 1 | 2 | 3 | 4 | 5 | 6) => {
  const {originalPositionFor} = (SourceMapConsumer as any)(basic);
  const {line, sourceURL} = originalPositionFor({lineNumber: 1, columnNumber: column});
  check(line === Math.floor((column - 1) / 2) + 1, `column ${column} is on line ${line}`);
  check(sourceURL === 'app.js', `column ${column} is in ${sourceURL}`);
};

/** Each place of a bundle belongs to the last section that starts before it. */
export const findsSections = (line: 1 | 2 | 3 | 4 | 5, starts: 1 | 2, next: 1 | 2) => {
  const lines = [0, starts, starts + next];
  const {originalPositionFor} = (SourceMapConsumer as any)({
    version: 3,
    sections: lines.map((start, index) => ({
      offset: {line: start, column: 0},
      map: {...basic, sources: [`${index}.js`], mappings: ';;;;'.replaceAll(';', 'AAAA,EACA;')},
    })),
  });
  const {sourceURL} = originalPositionFor({lineNumber: line, columnNumber: 1});
  const expected = lines.filter(start => start <= line - 1).length - 1;
  check(sourceURL === `${expected}.js`, `line ${line} is in ${sourceURL}, not ${expected}.js`);
};

/** Sections out of order are refused. */
export const refusesOverlaps = (first: Small, second: Small) => {
  let isRefused = false;
  try {
    (SourceMapConsumer as any)({
      version: 3,
      sections: [first, second].map(line => ({offset: {line, column: 0}, map: basic})),
    });
  } catch {
    isRefused = true;
  }
  check(isRefused === second < first, `${first}, ${second}: ${isRefused}`);
};

interface Entry {
  readonly line: number;
  readonly column: number;
  readonly name: string;
}

/** Each place of a file has the name of the last entry before it. */
export const findsHookNames = (
  line: 1 | 2 | 3 | 4 | 5,
  column: 0 | 1 | 2 | 3 | 4 | 5,
  secondLine: 1 | 2 | 3,
  thirdLine: 3 | 4,
) => {
  const entries: Array<Entry> = [
    {line: 1, column: 0, name: '<no-hook>'},
    {line: secondLine, column: 2, name: 'count'},
    {line: thirdLine, column: 3, name: '<no-hook>'},
    {line: thirdLine, column: 5, name: 'theme'},
  ];
  const names = ['<no-hook>', 'count', 'theme'];
  const mappings: Array<Array<Array<number>>> = [];
  for (const entry of entries) {
    const encoded = [entry.line, entry.column, names.indexOf(entry.name), -1];
    if (mappings.at(-1)?.[0][0] === entry.line) mappings.at(-1)!.push(encoded);
    else mappings.push([encoded]);
  }
  const isBefore = (entry: Entry) =>
    entry.line < line || (entry.line === line && entry.column <= column);
  // A line whose first entry comes later has no name of its own.
  if (!entries.some(entry => entry.line === line && entry.column <= column))
    if (entries.some(entry => entry.line === line)) return;
  const {name} = entries.filter(isBefore).at(-1)!;
  const found = (getHookNameForLocation as any)({line, column}, {names, mappings});
  check(found === (name === '<no-hook>' ? null : name), `${line}:${column} is ${found}`);
};

type Comment =
  | 'app.js.map'
  | './app.js.map'
  | '/static/app.js.map'
  | 'https://example.com/static/app.js.map';

/** The comment at the end of a script leads to the source map, and that to the original. */
export const followsComments = async (address: Comment, isLast: boolean, hasMap: boolean) => {
  const files: Record<string, string> = {
    'https://example.com/static/app.js': `code();\n//# sourceMappingURL=${address}\n${
      isLast ? '' : 'code();\n'
    }`,
  };
  if (hasMap) files['https://example.com/static/app.js.map'] = JSON.stringify(basic);
  const read = (url: string) =>
    url in files ? Promise.resolve(files[url]) : Promise.reject(new Error(url));
  const result: any = await (symbolicateSource as any)(
    read,
    'https://example.com/static/app.js',
    1,
    3,
  );
  const expected = isLast && hasMap ? ',https://example.com/static/app.js,2,1' : undefined;
  check(result?.location.join() === expected, `${address}: ${result?.location}`);
};
