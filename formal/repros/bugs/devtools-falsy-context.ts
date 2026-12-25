/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/**
 * DevTools shows the value that a consumer reads as its context: "To simplify
 * hydration and display logic for context, wrap in a value object. Otherwise simple
 * values (e.g. strings, booleans) become harder to handle." Without a provider the
 * value is the default of the context, but `inspectElementRaw` reads it with
 * `|| null`: a default of `0`, `false` or `''` shows as no context. The same value
 * from a provider, and in a class with a `contextType`, is shown.
 */
import {check, finish, until} from '../../src/devtools-repro.ts';
import {inspect, start} from '../../src/devtools-page.ts';

const devtools = await start();
const {React, ReactDOMClient, container, find} = devtools;
const Level = React.createContext(0);
Level.displayName = 'Level';
class Box extends React.Component {
  static contextType = Level;
  render() {
    return null;
  }
}
const consumer = React.createElement(Level.Consumer, null, (level: number) => level);
const App = () =>
  React.createElement(
    React.Fragment,
    null,
    consumer,
    React.createElement(Level.Provider, {value: 0}, consumer),
    React.createElement(Box),
  );
ReactDOMClient.createRoot(container).render(React.createElement(App));
await until('DevTools shows the page', () => find('Box'));
const show = async (name: string, nth?: number) => {
  const {value} = await inspect(devtools, find(name, nth).id);
  return value.context === null ? 'no context' : `context ${value.context.data.value}`;
};
const own = await show('Level.Consumer', 0);
const provided = await show('Level.Consumer', 1);
const box = await show('Box');
console.log(`the default 0: ${own}\nprovided 0: ${provided}\nthe default in a class: ${box}`);
check(provided === 'context 0' && box === 'context 0', '0 is never shown');
finish(own, 'context 0', 'no context', 'the consumer has no context');
