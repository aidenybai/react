// @mutant react-devtools-shared/src/hooks/parseHookNames/loadSourceAndMetadata.js :: dedupedFetchPromises.set(url, fetchPromise); => void 0;
// @mutant react-devtools-shared/src/hooks/parseHookNames/loadSourceAndMetadata.js :: url = `${baseURL}/${url}`; => void 0;
// @mutant react-devtools-shared/src/hooks/parseHookNames/parseSourceAndMetadata.js :: originalSourceLineNumber = line; => originalSourceLineNumber = lineNumber;
// @mutant react-devtools-shared/src/hooks/parseHookNames/parseSourceAndMetadata.js :: metadataConsumer.hasHookMap(originalSourceURL) => metadataConsumer.hasHookMap('')
import '../../src/devtools-globals.ts';
import '../../host/text-decoder.js';
import {
  parseHookNames,
  purgeCachedMetadata,
} from '../../.source/devtools/packages/react-devtools-shared/src/hooks/parseHookNames/index.js';

type Script = 'app' | 'menu';
/** What the comment of a script leads to. A map with "names" has the names of the Hooks itself. */
type Link = 'nothing' | 'inline' | 'address' | 'relative' | 'missing' | 'names';

const folder = 'https://shop.example/js/';
const variables = {app: ['count', 'theme'], menu: ['shown', 'value']};
/**
 * In the script each Hook is at column 6 of its line, and in the source it is two lines further
 * down. With names in the map nobody has to parse the source, and here nobody could.
 */
const createMap = (script: Script, link: Link) =>
  JSON.stringify({
    version: 3,
    sources: [`${script}.js`],
    sourcesContent: [
      link === 'names'
        ? 'const ('
        : `\n\n${variables[script].map(name => `const [${name}] = useState(0);`).join('\n')}`,
    ],
    names: [],
    mappings: 'AAEA,MAAgB,cAAc;AAC9B,MAAgB,cAAc',
    ...(link === 'names'
      ? {
          x_react_sources: [
            [{names: ['<no-hook>', `${script}1`, `${script}2`], mappings: 'CAAA;GQCA;IACA'}],
          ],
        }
      : {}),
  });
const getExpected = (script: Script, line: 1 | 2, link: Link) => {
  if (link === 'nothing' || link === 'missing') return line === 1 ? 'a' : 'b';
  return link === 'names' ? `${script}${line}` : variables[script][line - 1];
};

/** DevTools keeps what it saw, so the check is an action that runs once. */
let isOver = false;
let failure: string | null = null;

const createHook = (name: string, script: Script, line: number) => ({
  id: 0,
  name,
  value: 0,
  subHooks: [],
  hookSource: {
    lineNumber: line,
    columnNumber: 7,
    fileName: `${folder}${script}.js`,
    functionName: 'App',
  },
});

/**
 * A component has the first Hook of app.js, an effect, and another Hook. Each Hook gets its name
 * from the source, or from the script if there is no map, and each file is loaded once. The
 * sources have different names: see repros/bugs/devtools-hook-names-same-file-name.ts. Addresses
 * without a host are left out: see repros/bugs/devtools-hook-map-address.ts.
 */
export const namesHooks = async (link: Link, script: Script, line: 1 | 2, other: Link) => {
  if (isOver) return;
  // The same Hook twice, or a second script, when the first one has a relative address or names.
  if (link !== 'relative' && (script === 'menu' || line === 1) && link !== 'names') return;
  if (script === 'app' ? other !== link : line === 2 || (other !== link && link === 'names'))
    return;
  isOver = true;
  const links = {app: link, menu: other};
  const requests: Array<string> = [];
  const read = (address: string): string | undefined => {
    requests.push(address);
    const name = address.slice(folder.length).split('.')[0] as Script;
    if (address === `${folder}${name}.js.map`) {
      return links[name] === 'missing' ? undefined : createMap(name, links[name]);
    }
    if (address !== `${folder}${name}.js`) return undefined;
    const target = {
      nothing: '',
      inline: `data:application/json;base64,${btoa(createMap(name, links[name]))}`,
      address: `${folder}${name}.js.map`,
      relative: `${name}.js.map`,
      missing: `${name}.js.map`,
      names: `${name}.js.map`,
    }[links[name]];
    return `var a=useState(0);\nvar b=useState(0);\n${
      target === '' ? '' : `//# sourceMappingURL=${target}`
    }`;
  };
  (globalThis as any).fetch = (address: string) => {
    const text = read(address);
    return Promise.resolve({ok: text !== undefined, text: () => Promise.resolve(text)});
  };
  const hooks = [
    createHook('State', 'app', 1),
    createHook('Effect', 'app', 9),
    createHook('State', script, line),
  ];
  const names: Map<string, string> = await (parseHookNames as any)(hooks, (address: string) =>
    Promise.resolve(read(address)),
  );
  const seen = [names.get(`${folder}app.js:1:7`), names.get(`${folder}${script}.js:${line}:7`)];
  const expected = [getExpected('app', 1, link), getExpected(script, line, links[script])];
  if (seen.join() !== expected.join()) failure = `${seen.join()} instead of ${expected.join()}`;
  // As after Fast Refresh. Without it, each state has the syntax trees.
  (purgeCachedMetadata as any)();
  if (new Set(requests).size < requests.length) failure = `loads ${requests.join()}`;
};

export const neverFails = () => failure === null;
