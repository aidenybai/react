// @mutant react-devtools-shared/src/backend/fiber/renderer.js :: return ElementTypeClass; => return ElementTypeFunction;
// @mutant react-devtools-shared/src/backend/fiber/renderer.js :: return key === null; => return true;
import {React} from '../../src/devtools.ts';
import {openPage} from '../../src/devtools-protocol.ts';

const CONTEXT = 2;
type Page = 'provided' | 'wrapped' | 'plain';
const h = React.createElement as any;
const Theme = React.createContext('light');
const Leaf = () => null;
class Box extends (React.Component as any) {
  static contextType = Theme;
  declare props: any;
  render() {
    return this.props.children;
  }
}
const Same = React.memo(Leaf);
const Compared = React.memo(Leaf, () => false);
const Input = React.forwardRef(function Field(_props: any, _ref: any) {
  return h('i');
});

/** Classes, providers and consumers of a context and wrapped components, below modes and profilers. */
const protocol = openPage<Page>(
  {
    provided: () =>
      h(Theme.Provider, {value: 'dark'}, h(Box, null, h(Same), h(Input, {key: 1})), h(Box)),
    wrapped: () =>
      h(
        React.StrictMode,
        null,
        h(Box, null, h(React.Profiler, {id: 'P', onRender: () => {}}, h(Input, {key: 1}))),
        h(Theme.Provider, {value: 'light', key: 2}, h(Compared)),
      ),
    plain: () =>
      h(
        Box,
        null,
        h(
          React.Fragment,
          {key: 3},
          h(Leaf),
          h(Theme.Consumer, null, () => h(Same)),
        ),
      ),
  },
  'provided',
  CONTEXT,
  1,
  true,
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

/**
 * After each message, and not only at the end, the store has a tree that the page had.
 * @refines ./OperationsTypes.tla
 */
export const refinesOperations = () => protocol.show();
