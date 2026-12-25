/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * For the repros of React Compiler: compiles a component with the source of this commit and with
 * the published package, and renders it with React DOM, next to the component as it is written.
 */
import * as fs from 'node:fs';
import {createRequire} from 'node:module';
import * as path from 'node:path';
import * as babel from '@babel/core';

const require = createRequire(import.meta.url);

const {JSDOM} = require('jsdom');
const {window} = new JSDOM('<!doctype html>');
Object.assign(globalThis, {window, document: window.document, IS_REACT_ACT_ENVIRONMENT: false});
const React = require('react');
const {createRoot} = require('react-dom/client');
const {flushSync} = require('react-dom');

export interface Build {
  readonly name: string;
  readonly plugin: unknown;
}

const prepared = path.join(
  import.meta.dirname,
  '../.source',
  'compiler/compiler/packages/babel-plugin-react-compiler/src/Babel/BabelPlugin.js',
);
export const published: Build = {
  name: 'babel-plugin-react-compiler of npm',
  plugin: require('babel-plugin-react-compiler').default,
};
/** What `node src/source.ts compiler` writes. */
export const source: Build | undefined = fs.existsSync(prepared)
  ? {name: 'the source of this commit', plugin: (await import(prepared)).default}
  : undefined;

export interface Loaded {
  readonly code: string;
  /** The errors that made the compiler skip a function. */
  readonly errors: ReadonlyArray<string>;
  readonly Component: any;
}

/** Compiles a module that exports `Component`. Without a build it only gets the JSX transform. */
export const load = (text: string, build?: Build, options: object = {}): Loaded => {
  const errors: Array<string> = [];
  const logEvent = (_: string, event: any) => {
    if (event.kind === 'CompileError' || event.kind === 'PipelineError') {
      errors.push(event.detail?.reason ?? String(event.data).split('\n')[0]);
    }
  };
  const code = babel.transformSync(text, {
    babelrc: false,
    configFile: false,
    filename: 'Component.jsx',
    plugins: [
      ...(build === undefined
        ? []
        : [[build.plugin, {panicThreshold: 'none', logger: {logEvent}, ...options}] as any]),
    ],
    presets: [require.resolve('@babel/preset-react')],
  })!.code!;
  const module: any = {};
  const commonjs = babel.transformSync(code, {
    babelrc: false,
    configFile: false,
    plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')],
  })!.code!;
  new Function('require', 'exports', 'React', commonjs)(require, module, React);
  return {code, errors, Component: module.Component};
};

/** The text on the page after each render with the next props, or the error. */
export const render = (Component: any, props: ReadonlyArray<object>): Array<string> => {
  const container = document.createElement('div');
  let error: unknown;
  const root = createRoot(container, {onUncaughtError: (thrown: unknown) => (error = thrown)});
  const shown = props.map(next => {
    error = undefined;
    flushSync(() => root.render(React.createElement(Component, next)));
    return error === undefined ? container.innerHTML : String(error);
  });
  flushSync(() => root.unmount());
  return shown;
};

/** Prints what each build shows, and exits with 1 when this commit differs from the original. */
export const compare = (
  text: string,
  props: ReadonlyArray<object> | (() => ReadonlyArray<object>),
  options?: object,
): void => {
  const getProps = typeof props === 'function' ? props : () => props;
  const expected = render(load(text).Component, getProps());
  console.log('as written:', expected);
  const isWrong = [published, ...(source === undefined ? [] : [source])].map(build => {
    const {Component, errors} = load(text, build, options);
    const shown = render(Component, getProps());
    console.log(`${build.name}:`, shown, ...errors);
    return JSON.stringify(shown) !== JSON.stringify(expected);
  });
  process.exitCode = isWrong.at(-1) ? 1 : 0;
};
