// @mutant react-devtools-shared/src/backend/fiber/renderer.js :: j < pendingRealUnmountedIDs.length; => j < pendingRealUnmountedIDs.length - 1;
// @mutant react-devtools-shared/src/devtools/store.js :: parentElement.children.splice(index, 1); => void index;
import {React} from '../../src/devtools.ts';
import {openPage} from '../../src/devtools-protocol.ts';

const HOST = 7;
type Page = 'list' | 'reversed' | 'empty';
const App = ({children}: any) => children;
const Leaf = () => null;
const h = React.createElement as any;

/** Another order of the children, and an empty page. */
const protocol = openPage<Page>(
  {
    list: () => h(App, null, h(Leaf, {key: 1}), h('p', {key: 2}, h(Leaf))),
    reversed: () => h(App, null, h('p', {key: 2}, h(Leaf)), h(Leaf, {key: 1})),
    empty: () => null,
  },
  'list',
  HOST,
  2,
);

/** tla-ts takes `@fair` into account only in a module that has a `let`. */
let isFair = true;

export const commit = (page: Page) => protocol.commit(page);
export const commitAgain = () => protocol.commitAgain();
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
