/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Compiles a program with all of React Compiler and runs the result, in Node and in tla-ts alike. It
 * needs no `@babel/core`: the plugin's work is in `compileProgram`.
 */
import {parse} from '@babel/parser';
// @ts-expect-error The copy has no types.
import traverse from '../.source/compiler-program/node_modules/@babel/traverse/lib/index.js';
import {parsePluginOptions} from '../.source/compiler-program/compiler/packages/babel-plugin-react-compiler/src/Entrypoint/Options.js';
import {compileProgram} from '../.source/compiler-program/compiler/packages/babel-plugin-react-compiler/src/Entrypoint/Program.js';
import {interpret} from './interpret.ts';

export interface Compiled {
  /** The syntax tree. */
  readonly program: any;
  /** Why the compiler left a function as it was. */
  readonly skipped: ReadonlyArray<string>;
}

/** The syntax tree without the compiler. */
export const read = (text: string): any => parse(text, {plugins: ['jsx'], sourceType: 'module'});

export const compile = (text: string, options: object = {}): Compiled => {
  const ast = read(text);
  const skipped: Array<string> = [];
  const logEvent = (_: string | null, event: any) => {
    if (event.kind === 'CompileSuccess') return;
    const {detail, reason} = event;
    skipped.push(String(detail?.reason ?? detail?.options?.reason ?? reason ?? event.kind));
  };
  const opts = parsePluginOptions({panicThreshold: 'none', logger: {logEvent}, ...options} as any);
  (traverse.default ?? traverse)(ast, {
    Program(path: any) {
      (compileProgram as any)(path, {opts, filename: 'a.jsx', comments: ast.comments, code: text});
      path.stop();
    },
  });
  return {program: ast.program, skipped};
};

const EMPTY = Symbol.for('react.memo_cache_sentinel');
/** Runs a program and returns its functions with the names. */
export const load = (
  program: any,
  names: ReadonlyArray<string>,
  scope: Readonly<Record<string, unknown>> = {},
): {
  functions: ReadonlyArray<(props: any) => unknown>;
  /** Starts with an empty cache. */
  mount: () => void;
  /** What the cache has now. */
  getCache: () => ReadonlyArray<unknown>;
} => {
  let cache: Array<unknown> | undefined;
  const all = {
    Symbol,
    String,
    // The memo cache of React keeps its array for as long as the component is mounted.
    _c: (size: number) => (cache ??= new Array(size).fill(EMPTY)),
    h: (type: unknown, own: object | null, ...children: Array<unknown>) => ({
      type,
      ...own,
      children,
    }),
    ...scope,
  };
  const get = interpret(program, all);
  return {
    functions: names.map(get),
    mount: () => {
      cache = undefined;
    },
    getCache: () => cache ?? [],
  };
};
