// @mutant react-devtools-shared/src/backend/utils/parseStackTrace.js :: name = name.slice(6); => void 0;
// @mutant react-devtools-shared/src/backend/utils/parseStackTrace.js :: let filename = parsed[2] || parsed[5] || ''; => let filename = parsed[2] || '';
// @mutant react-devtools-shared/src/devtools/views/Components/formatLocationForDisplay.js :: if (line === 0) { => if (false) {
import {check} from '../../src/World.ts';
import '../../src/devtools-globals.ts';
import {
  extractLocationFromComponentStack,
  parseStackTraceFromString,
} from '../../.source/devtools/packages/react-devtools-shared/src/backend/utils/parseStackTrace.js';
import formatLocationForDisplay from '../../.source/devtools/packages/react-devtools-shared/src/devtools/views/Components/formatLocationForDisplay.js';

type Frame = 'named' | 'method' | 'nameless' | 'async' | 'native' | 'spaces';
type Row = readonly [name: string, file: string, line: number, column: number, isAsync: boolean];

/** How V8 writes a call, and what it says. */
const chrome: Record<Frame, {text: string; row: Row}> = {
  named: {
    text: '    at App (https://example.com/app.js:1:20)',
    row: ['App', 'https://example.com/app.js', 1, 20, false],
  },
  method: {
    text: '    at Object.run [as start] (webpack:///./src/app.js?a=(b):3:4)',
    row: ['Object.run [as start]', 'webpack:///./src/app.js?a=(b)', 3, 4, false],
  },
  nameless: {text: '    at file:///app.js:5:6', row: ['', 'file:///app.js', 5, 6, false]},
  async: {
    text: '    at async load (file:///app.js:7:8)',
    row: ['load', 'file:///app.js', 7, 8, true],
  },
  native: {text: '    at Array.map (<anonymous>)', row: ['Array.map', '', 0, 0, false]},
  spaces: {
    text: '    at new Panel (file:///my app/panel.js:9:10)',
    row: ['new Panel', 'file:///my app/panel.js', 9, 10, false],
  },
};
const firefox: Record<Frame, {text: string; row: Row}> = {
  named: {
    text: 'App@https://example.com/app.js:1:20',
    row: ['App', 'https://example.com/app.js', 1, 20, false],
  },
  method: {
    text: 'run/start@webpack:///./src/app.js:3:4',
    row: ['run/start', 'webpack:///./src/app.js', 3, 4, false],
  },
  nameless: {text: '@file:///app.js:5:6', row: ['', 'file:///app.js', 5, 6, false]},
  async: {
    text: 'async*load@file:///app.js:7:8',
    row: ['async*load', 'file:///app.js', 7, 8, false],
  },
  native: {
    text: '["a@b"]@file:///app.js:1:2',
    row: ['["a@b"]', 'file:///app.js', 1, 2, false],
  },
  spaces: {
    text: 'Panel@file:///my app/panel.js:9:10',
    row: ['Panel', 'file:///my app/panel.js', 9, 10, false],
  },
};
type Bottom = 'none' | 'react_stack_bottom_frame' | 'react-stack-bottom-frame';

const createStack = (isChrome: boolean, frames: ReadonlyArray<Frame>, bottom: Bottom) => {
  const lines = frames.map(frame => (isChrome ? chrome : firefox)[frame].text);
  if (bottom !== 'none')
    lines.push(
      isChrome ? `    at ${bottom} (file:///react.js:1:1)` : `${bottom}@file:///react.js:1:1`,
      isChrome ? '    at work (file:///react.js:2:2)' : 'work@file:///react.js:2:2',
    );
  return (isChrome ? 'Error: react-stack-top-frame\n' : '') + lines.join('\n');
};

/** The parser finds the calls that the engine wrote, up to the bottom frame of React. */
export const readsStacks = (
  isChrome: boolean,
  first: Frame,
  second: Frame,
  bottom: Bottom,
  skipped: 0 | 1 | 2,
) => {
  // Without an address, nothing tells the engines apart.
  if (first === 'native' && second === 'native' && bottom === 'none') return;
  const frames = [first, second];
  const rows: Array<any> = (parseStackTraceFromString as any)(
    createStack(isChrome, frames, bottom),
    skipped,
  );
  const expected = frames.slice(skipped).map(frame => (isChrome ? chrome : firefox)[frame].row);
  check(rows.length === expected.length, `${rows.length} calls`);
  expected.forEach((row, index) => {
    const [name, file, line, column, , , isAsync] = rows[index];
    check(
      [name, file, line, column, isAsync].join('|') === row.join('|'),
      `${rows[index]} is not ${row}`,
    );
  });
};

/** A component is where the first call with an address is. */
export const findsPlaces = (isChrome: boolean, first: Frame, second: Frame) => {
  const frames = [first, second].map(frame => (isChrome ? chrome : firefox)[frame].row);
  const place = (extractLocationFromComponentStack as any)(
    createStack(isChrome, [first, second], 'none'),
  );
  const expected = frames.find(row => row[1].includes(':'));
  check(
    expected === undefined ? place === null : place.join('|') === expected.slice(0, 4).join('|'),
    `the place is ${place}`,
  );
};

/** The short name keeps the folder of an index file. */
export const showsPlaces = (
  folder: '' | 'https://example.com/src/' | 'C:\\src\\' | '/src/',
  file: 'app.js' | 'index.js',
  line: 0 | 1 | 7,
) => {
  const name = file === 'index.js' && folder !== '' ? 'src/index.js' : file;
  const shown = (formatLocationForDisplay as any)(folder + file, line, 1);
  check(shown === (line === 0 ? name : `${name}:${line}`), `${folder}${file} shows ${shown}`);
};
