// @mutant react-devtools-shared/src/hooks/SourceMapMetadataConsumer.js :: if (reactMetadata != null) { => if (reactMetadata == null) {
// @mutant react-devtools-shared/src/hooks/SourceMapMetadataConsumer.js :: metadataMap.set(key, value); => if (!metadataMap.has(key)) metadataMap.set(key, value);
// @mutant react-devtools-shared/src/hooks/SourceMapMetadataConsumer.js :: const normalized = normalizeSourcePath(source, this._sourceMap); => const normalized = source;
import '../../src/devtools-globals.ts';
import {SourceMapMetadataConsumer} from '../../.source/devtools/packages/react-devtools-shared/src/hooks/SourceMapMetadataConsumer.js';

type Has = boolean;
type Format = 'react' | 'facebook';
type Root = 'none' | 'folder' | 'address';
const roots: Record<Root, string | undefined> = {
  none: undefined,
  folder: 'src',
  address: 'https://shop.example/src/',
};
/** How a source map can write the same three files. */
const spellings = {
  plain: ['a.js', 'lib/b.js', 'c.js'],
  dotted: ['./a.js', './lib/../lib/b.js', 'lib/../c.js'],
};
type Spelling = keyof typeof spellings;

/** The package keeps the paths that it has read, so each check is an action that runs once. */
let isOver = false;
let failure: string | null = null;
const check = (condition: boolean, message: string) => {
  if (!condition) failure = message;
};

/** Each file has one Hook, whose name tells the file and the section. It covers the whole file. */
const createHookMap = (name: string) => ({names: ['<no-hook>', name], mappings: 'CACA'});
const createMap = (
  sources: ReadonlyArray<string>,
  names: ReadonlyArray<string | null>,
  format: Format,
  sourceRoot: string | undefined,
) => {
  const metadata = names.map(name => (name === null ? null : [createHookMap(name)]));
  return {
    version: 3,
    sources,
    names: [],
    mappings: '',
    ...(sourceRoot === undefined ? {} : {sourceRoot}),
    ...(format === 'react'
      ? {x_react_sources: metadata}
      : {x_facebook_sources: metadata.map(item => (item === null ? null : [null, item]))}),
  };
};
const find = (map: unknown, source: string) => {
  const consumer = new (SourceMapMetadataConsumer as any)(map);
  const name = consumer.hookNameFor({line: 1, column: 0, source});
  check(consumer.hasHookMap(source) === (name !== null), `${source} has a map without a name`);
  return name;
};

/**
 * Each file of a source map has its own names, or none, however the map writes its path. In
 * `x_react_sources` a file without names comes last only: with
 * https://github.com/react/react/pull/37832, which is open, it may be anywhere.
 */
export const findsNames = (
  a: Has,
  b: Has,
  c: Has,
  format: Format,
  root: Root,
  spelling: Spelling,
) => {
  if (isOver) return;
  if (format === 'react' && ((!a && (b || c)) || (!b && c))) return;
  isOver = true;
  const names = [a ? 'inA' : null, b ? 'inB' : null, c ? 'inC' : null];
  const map = createMap(spellings[spelling], names, format, roots[root]);
  spellings.plain.forEach((file, index) => {
    const name = find(map, file);
    check(name === names[index], `${file} has ${name}, not ${names[index]}`);
  });
  check(find(map, 'd.js') === null, 'a file that the map does not have has a name');
};

/** "We only keep the metadata from the last occurrence of any given source". */
export const findsNamesInSections = (first: 0 | 1 | 2, second: 0 | 1 | 2, format: Format) => {
  if (isOver) return;
  isOver = true;
  const files = ['a.js', 'lib/b.js', 'c.js'];
  const map = {
    version: 3,
    sections: [first, second].map((file, index) => ({
      offset: {line: index, column: 0},
      map: createMap([files[file]], [`section${index}`], format, undefined),
    })),
  };
  files.forEach((file, index) => {
    const expected = index === second ? 'section1' : index === first ? 'section0' : null;
    const name = find(map, file);
    check(name === expected, `${file} has ${name}, not ${expected}`);
  });
};

export const neverFails = () => failure === null;
