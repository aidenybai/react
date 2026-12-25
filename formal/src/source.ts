/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Writes the source of React to `.source/<target>` without its types, so that
 * tla-ts and Node can load each module: `node src/source.ts [target...]`.
 *
 * Only three things change in a module: the types go, the imports become
 * relative paths, and the build constants such as `__DEV__` get their values.
 */
import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as path from 'node:path';
import * as babel from '@babel/core';
import {init, parse} from 'es-module-lexer';
import {modules, targets, type Target} from './targets.ts';

const require = createRequire(import.meta.url);
const flowRemoveTypes = require('flow-remove-types');
const root = path.join(import.meta.dirname, '..');
const repository = path.join(root, '..');
const output = path.join(root, '.source');

const SKIPPED = new Set(['node_modules', '__tests__', '__mocks__', 'npm', 'dist', 'fixtures']);
/** The build picks one of these by the longest prefix of the renderer's name. */
const HOST_CONFIGS: Readonly<Record<string, string>> = {
  'packages/react-reconciler/src/ReactFiberConfig.js': 'packages/react-reconciler/src/forks',
  'packages/react-server/src/ReactServerStreamConfig.js': 'packages/react-server/src/forks',
  'packages/react-server/src/ReactFizzConfig.js': 'packages/react-server/src/forks',
  'packages/react-server/src/ReactFlightServerConfig.js': 'packages/react-server/src/forks',
  'packages/react-client/src/ReactFlightClientConfig.js': 'packages/react-client/src/forks',
  'packages/shared/DefaultPrepareStackTrace.js': 'packages/shared/forks',
};

const listFiles = (folder: string): Array<string> =>
  fs.readdirSync(path.join(repository, folder), {withFileTypes: true}).flatMap(entry => {
    const file = `${folder}/${entry.name}`;
    if (SKIPPED.has(entry.name)) return [];
    if (entry.isDirectory()) return listFiles(file);
    return /\.(js|ts|tsx)$/.test(entry.name) &&
      !/\.d\.ts$|-test\.[jt]s$|\.config\.js$/.test(entry.name)
      ? [file]
      : [];
  });

const findFork = (file: string, renderer: string): string | undefined => {
  const name = path.basename(file, '.js');
  const segments = renderer.split('-');
  for (; segments.length > 0; segments.pop()) {
    const fork = `${HOST_CONFIGS[file]}/${name}.${segments.join('-')}.js`;
    if (fs.existsSync(path.join(repository, fork))) return fork;
  }
  return undefined;
};

/** The module that a build of the target has in place of `file`. */
export const getFork = (file: string, target: Target): string => {
  const own = target.replace?.[file];
  if (own !== undefined) return own;
  if (file === 'packages/shared/ReactSharedInternals.js') {
    return target.isReactServer
      ? 'packages/react/src/ReactSharedInternalsServer.js'
      : 'packages/react/src/ReactSharedInternalsClient.js';
  }
  if (file === 'packages/shared/ReactDOMSharedInternals.js') {
    return 'packages/react-dom/src/ReactDOMSharedInternals.js';
  }
  if (file === 'packages/shared/ReactFeatureFlags.js' && target.isExperimental) {
    return 'packages/shared/forks/ReactFeatureFlags.experimental.js';
  }
  if (HOST_CONFIGS[file] !== undefined && target.renderer !== undefined) {
    return findFork(file, target.renderer) ?? file;
  }
  return file;
};

const resolveFile = (file: string): string | undefined =>
  [file, `${file}.js`, `${file}.ts`, `${file}.tsx`, `${file}/index.js`, `${file}/index.ts`].find(
    candidate => {
      const full = path.join(repository, candidate);
      return fs.existsSync(full) && fs.statSync(full).isFile();
    },
  );

const resolveImport = (specifier: string, from: string, target: Target): string | undefined => {
  const own = target.replace?.[specifier] ?? modules[specifier];
  if (own !== undefined) return own;
  if (specifier === 'react') {
    return `packages/react/src/${target.isReactServer ? 'ReactServer' : 'ReactClient'}.js`;
  }
  if (specifier === 'react-dom' && target.isReactServer) {
    return 'packages/react-dom/src/ReactDOMReactServer.js';
  }
  const file = specifier.startsWith('.')
    ? path.posix.join(path.posix.dirname(from), specifier)
    : specifier === 'react-compiler-runtime'
    ? 'compiler/packages/react-compiler-runtime/src/index'
    : `packages/${specifier}`;
  return resolveFile(file);
};

const getOutput = (name: string, file: string) =>
  path.join(output, name, file.replace(/\.tsx?$/, '.js').replace(/\.css$/, '.css.js'));

/** Whether JavaScript has JSX, which `flow-remove-types` leaves as it is. */
const hasJsx = (text: string): boolean => {
  if (!/<\/|\/>/.test(text)) return false;
  let isFound = false;
  const ast = babel.parseSync(text, {
    babelrc: false,
    configFile: false,
    parserOpts: {plugins: ['jsx']},
  });
  babel.types.traverseFast(ast!, node => {
    isFound ||= node.type === 'JSXElement' || node.type === 'JSXFragment';
  });
  return isFound;
};

const removeTypes = (file: string, text: string): string => {
  const isFlow = file.endsWith('.js');
  const source = isFlow ? flowRemoveTypes(text, {all: true}).toString() : text;
  if (isFlow && !hasJsx(source)) return source;
  return babel.transformSync(source, {
    filename: path.join(repository, file),
    babelrc: false,
    configFile: false,
    retainLines: true,
    presets: isFlow
      ? [require.resolve('@babel/preset-react')]
      : [[require.resolve('@babel/preset-typescript'), {onlyRemoveTypeImports: false}]],
  })!.code!;
};

/** The code path analysis of eslint-plugin-react-hooks, copied from ESLint, is still CommonJS. */
const useModules = (file: string, text: string): string =>
  file.includes('/code-path-analysis/')
    ? text
        .replace(/^const (\w+) = require\(('[^']+')\);$/gm, 'import $1 from $2;')
        .replace(/^module\.exports = /m, 'export default ')
    : text;

const rewrite = (file: string, name: string, target: Target, files: Set<string>): string => {
  // The names of the classes don't matter.
  if (file.endsWith('.css')) return 'export default {};\n';
  const isDev = target.isDev === true;
  let text = useModules(
    file,
    removeTypes(file, fs.readFileSync(path.join(repository, file), 'utf8')),
  );
  for (const item of [...parse(text)[0]].reverse()) {
    if (item.specifier === undefined || item.specifier === null) continue;
    const found = resolveImport(item.specifier, file, target);
    if (found === undefined) {
      if (item.specifier.startsWith('.')) {
        throw new Error(`${file} imports ${item.specifier}, which doesn't exist`);
      }
      continue;
    }
    const fork = getFork(found, target);
    // A set visits what is added during a loop, so the modules of other packages follow.
    files.add(fork);
    const to = getOutput(name, fork);
    const relative = path.relative(path.dirname(getOutput(name, file)), to);
    const specifier = relative.startsWith('.') ? relative : `./${relative}`;
    text =
      text.slice(0, item.start) +
      (item.type === 'dynamic' ? JSON.stringify(specifier) : specifier) +
      text.slice(item.end);
  }
  const constants = {
    __DEV__: isDev,
    __EXPERIMENTAL__: target.isExperimental === true,
    __PROFILE__: target.isProfile ?? isDev,
    __VARIANT__: false,
    __TEST__: false,
  };
  // On the first line, so that the lines of the source keep their numbers.
  const used = Object.entries(constants).filter(([constant]) => text.includes(constant));
  return used.map(([constant, value]) => `const ${constant} = ${value}; `).join('') + text;
};

const copyPackages = (folder: string, target: Target) => {
  for (const [name, replaced] of Object.entries(target.copies ?? {})) {
    const from = path.dirname(require.resolve(`${name}/package.json`));
    const to = path.join(folder, 'node_modules', name);
    fs.cpSync(from, to, {recursive: true, filter: file => !file.endsWith('.map')});
    for (const file of fs.globSync('**/*.js', {cwd: to})) {
      const full = path.join(to, file);
      let text = fs.readFileSync(full, 'utf8');
      for (const [specifier, own] of Object.entries(replaced)) {
        const relative = path.relative(path.dirname(full), path.join(repository, own));
        text = text.replaceAll(`require("${specifier}")`, `require(${JSON.stringify(relative)})`);
      }
      fs.writeFileSync(full, text);
    }
  }
};

export const writeTarget = (name: string): number => {
  const target = targets[name];
  const folder = path.join(output, name);
  fs.rmSync(folder, {recursive: true, force: true});
  copyPackages(folder, target);
  const listed = target.packages.flatMap(listFiles);
  const files = new Set([...listed, ...Object.values(target.replace ?? {})]);
  for (const file of files) {
    const to = getOutput(name, file);
    fs.mkdirSync(path.dirname(to), {recursive: true});
    fs.writeFileSync(to, rewrite(file, name, target, files));
    const exposed = target.expose?.[file];
    if (exposed !== undefined) fs.appendFileSync(to, `\nexport {${exposed.join(', ')}};\n`);
  }
  // tla-ts tells the modules of two targets apart by the name of the package.
  const manifest = {name: `source-${name}`, type: 'module'};
  fs.writeFileSync(path.join(folder, 'package.json'), `${JSON.stringify(manifest)}\n`);
  return files.size;
};

if (import.meta.main) {
  await init;
  const names = process.argv.slice(2);
  for (const name of names.length > 0 ? names : Object.keys(targets)) {
    console.log(`${name}: ${writeTarget(name)} modules`);
  }
}
