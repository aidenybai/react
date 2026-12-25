// @mutant react-devtools-core/src/backend.js :: if (retryTimeoutID === null) { => if (true) {
// @mutant react-devtools-core/src/backend.js :: ws.send(JSON.stringify({event, payload})); => void 0;
// @mutant react-devtools-core/src/backend.js :: if (!isAppActive()) { => if (false) {
import {
  createRoot,
  flushSync,
  install,
  React,
  Reconciler,
  showFibers,
  showStore,
  world,
} from '../../src/devtools.ts';
import {connectToDevTools} from '../../.source/devtools/packages/react-devtools-core/src/backend.js';
import Bridge from '../../.source/devtools/packages/react-devtools-shared/src/bridge.js';
import Store from '../../.source/devtools/packages/react-devtools-shared/src/devtools/store.js';

/** A `WebSocket` of the app. The other end is in the window of the standalone DevTools. */
class Socket {
  readonly OPEN = 1;
  readyState = 0;
  onopen = () => {};
  onclose = () => {};
  onerror = () => {};
  onmessage = (_event: {data: string}) => {};
  readonly sent: Array<string> = [];
  constructor() {
    sockets = [...sockets, this];
    connectsHidden ||= !isActive;
  }
  send(text: string) {
    this.sent.push(text);
  }
}
let sockets: ReadonlyArray<Socket> = [];
let isActive = true;
let connectsHidden = false;
(window as any).WebSocket = Socket;

const hook = install();
(Reconciler as any).injectIntoDevTools();
const App = () => null;
const Menu = () => null;
const root = createRoot();
flushSync(() => root.render(React.createElement(App)));
world.settle();

connectToDevTools({isAppActive: () => isActive});

/** The window of DevTools: a store for each connection. */
let store: any = null;
let frontend: Socket | null = null;
let receive: (message: unknown) => void = () => {};
const settle = () => {
  world.runMicrotasks();
  if (frontend === null) return;
  while (frontend.sent.length > 0) {
    receive(JSON.parse(frontend.sent.shift()!));
    world.runMicrotasks();
  }
};

/** React and DevTools number things, so without a bound the states never end. */
const limit = 4;
let steps = 0;
const canStep = () => steps < limit && ++steps > 0;
const getLast = (): Socket | undefined => sockets.at(-1);

export const open = () => {
  const socket = getLast();
  if (socket?.readyState !== 0 || !canStep()) return;
  const listeners: Array<(message: unknown) => void> = [];
  receive = message => listeners.slice().forEach(listener => listener(message));
  socket.readyState = 1;
  frontend = socket;
  const bridge = new (Bridge as any)({
    listen: (listener: (message: unknown) => void) => {
      listeners.push(listener);
      return () => {};
    },
    send: (event: string, payload: unknown) => {
      if (socket.readyState === 1) socket.onmessage({data: JSON.stringify({event, payload})});
    },
  });
  store = new (Store as any)(bridge);
  socket.onopen();
  settle();
};
/** The network ends: with an error first, or not. A browser closes the socket after an error. */
export const close = (hasError: boolean) => {
  const socket = getLast();
  if (socket === undefined || socket.readyState > 1 || !canStep()) return;
  socket.readyState = 3;
  frontend = null;
  store = null;
  if (hasError) socket.onerror();
  socket.onclose();
  world.runMicrotasks();
};
/**
 * The page renders. If the socket has just closed, the app hears about it when it sends. A page
 * that is empty when DevTools connects is left out: see repros/bugs/devtools-empty-root-connect.ts.
 */
let isMenu = false;
export const render = (isClosing: boolean) => {
  const socket = getLast();
  if ((isClosing && socket?.readyState !== 1) || !canStep()) return;
  if (isClosing) {
    socket!.readyState = 2;
    frontend = null;
    store = null;
  }
  isMenu = !isMenu;
  flushSync(() => root.render(React.createElement(isMenu ? Menu : App)));
  world.settle();
  settle();
  if (isClosing) {
    socket!.readyState = 3;
    socket!.onclose();
  }
};
export const hide = () => {
  if (isActive && canStep()) isActive = false;
};
let hiddenTicks = 0;
export const show = () => {
  isActive = true;
  hiddenTicks = 0;
};
/**
 * The browser fires timers.
 * @fair
 */
export const tick = () => {
  // While the user is elsewhere, nothing changes but the time.
  if ((!isActive && hiddenTicks === 1) || sockets.length === limit) return;
  if (!isActive) hiddenTicks++;
  world.runTimer();
};

/** There is one connection, or else one timer that tries again. */
export const triesAgain = () => {
  const live = sockets.filter(({readyState}) => readyState < 2).length;
  return live <= 1 && world.timers.length === 1 - live;
};

/** Each connection gets the whole page. */
export const showsPage = () =>
  store === null || showStore(store) === showFibers([root], {types: [], names: []});

/** It doesn't try while the user is in another app. */
export const waitsForUser = () => !connectsHidden;

export const neverThrows = () => root.errors.length === 0;
