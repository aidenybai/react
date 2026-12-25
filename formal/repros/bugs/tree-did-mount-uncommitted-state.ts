/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * When a Suspense boundary shows its content again, React calls
 * `componentDidMount` of the classes in it
 * (https://react.dev/reference/react/Suspense#caveats says that layout effects
 * run again). `this.state` and `this.props` must be what is on the screen.
 * They aren't if a transition rendered the class but hasn't committed: the
 * instance keeps what that render put there, because `reappearLayoutEffects`
 * calls `componentDidMount` without setting them. `componentWillUnmount` sets
 * them first for this reason.
 *
 * Here a room is on the screen, and `componentDidMount` connects to another.
 */
import {Component, createElement as h, startTransition, Suspense, use, useState} from 'react';
import {JSDOM} from 'jsdom';

const {window} = new JSDOM('<div id="root"></div>');
Object.assign(globalThis, {window, document: window.document});
const {createRoot} = await import('react-dom/client');
const {flushSync} = await import('react-dom');

const sleep = (milliseconds: number) => new Promise(resolve => setTimeout(resolve, milliseconds));
const never = new Promise<string>(() => {});
const ready = Promise.resolve('');
let resolveMessages = (_messages: string) => {};
const messages = new Promise<string>(resolve => (resolveMessages = resolve));

let connected: string | null = null;
let setRoom = (_room: string) => {};
let setData = (_data: Promise<string>) => {};
let setSidebar = (_data: Promise<string>) => {};

class Room extends Component<{room: string}> {
  componentDidMount() {
    connected = this.props.room;
  }
  componentDidUpdate() {
    connected = this.props.room;
  }
  componentWillUnmount() {
    connected = null;
  }
  render() {
    return h('p', null, this.props.room);
  }
}
const Messages = () => {
  const [data, set] = useState(ready);
  setData = set;
  return use(data);
};
const Sidebar = () => {
  const [data, set] = useState(ready);
  setSidebar = set;
  return use(data);
};
const App = () => {
  const [room, set] = useState('general');
  setRoom = set;
  return [
    h(Suspense, {key: 'content', fallback: 'loading'}, h(Room, {room}), h(Messages)),
    h(Sidebar, {key: 'sidebar'}),
  ];
};

createRoot(document.getElementById('root')!).render(h(App));
await sleep(100);
// The messages load again, so the fallback shows.
flushSync(() => setData(messages));
// A transition to another room waits for its sidebar.
startTransition(() => {
  setRoom('random');
  setSidebar(never);
});
await sleep(100);
resolveMessages('');
await sleep(500);
const paragraph = document.querySelector('p')!;
const shown = paragraph.style.display === 'none' ? null : paragraph.textContent;
console.log(`On the screen: ${shown}. Connected to: ${connected}. They should be the same.`);
process.exit(shown === connected ? 0 : 1);
