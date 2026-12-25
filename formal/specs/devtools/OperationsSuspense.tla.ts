// @mutant react-devtools-shared/src/devtools/store.js :: suspense.isSuspended = isSuspended; => void 0;
// @mutant react-devtools-shared/src/backend/fiber/renderer.js :: operations[i++] = isSuspended ? 1 : 0; => operations[i++] = 0;
import {React} from '../../src/devtools.ts';
import {openPage} from '../../src/devtools-protocol.ts';

const HOST = 7;
type Page = 'list' | 'shown' | 'waits';
const never = new Promise(() => {});
const App = ({children}: any) => children;
const Leaf = () => null;
const Wait = () => {
  throw never;
};
const h = React.createElement as any;

/** A boundary mounts with its content or its fallback, and suspends with its content mounted. */
const protocol = openPage<Page>(
  {
    list: () => h(App, null, h(Leaf, {key: 1}), h('p', {key: 2}, h(Leaf))),
    shown: () => h(App, null, h(React.Suspense, {key: 3, fallback: h('i')}, h(Leaf))),
    waits: () => h(App, null, h(React.Suspense, {key: 3, fallback: h('i')}, h(Leaf), h(Wait))),
  },
  'list',
  HOST,
  2,
);

/** tla-ts takes `@fair` into account only in a module that has a `let`. */
let isFair = true;

export const commit = (page: Page) => protocol.commit(page);
export const open = () => protocol.open();
export const toggleFilter = () => protocol.toggleFilter();

/** @fair */
export const receive = () => {
  if (isFair) protocol.receive();
};

export const sendsEachChange = () => protocol.sendsEachChange();
export const followsPage = () => protocol.followsPage();
export const findsRows = () => protocol.findsRows();

/** @alwaysEventually */
export const arrives = () => protocol.arrives();

/** @refines ./Operations.tla */
export const refinesOperations = () => protocol.show();
