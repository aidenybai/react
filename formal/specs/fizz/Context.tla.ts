// Two contexts whose providers nest, end and are left in every order, as the tasks of a request do.
// @mutant react-server/src/ReactFizzNewContext.js :: popToNearestCommonAncestor(prev, parentNext); => popToNearestCommonAncestor(prev.parent ?? prev, parentNext.parent ?? parentNext);
// @mutant react-server/src/ReactFizzNewContext.js :: popAllPrevious(parentPrev); => return;
// The server first: its modules import each other in a circle.
import '../../.source/fizz-text/packages/react-server/src/ReactFizzServer.js';
import * as NewContext from '../../.source/fizz-text/packages/react-server/src/ReactFizzNewContext.js';
import {createContext} from '../../.source/fizz-text/packages/react/src/ReactContext.js';

const contexts: Array<any> = [createContext(0), createContext(0)];
const nodes: Array<any> = [];
const views: Array<Array<number>> = [];

const read = (): Array<number> => contexts.map(context => NewContext.readContext(context) as any);

const activeNode = (): number => nodes.indexOf(NewContext.getActiveContext()) + 1;

export const push = (context: 0 | 1) => {
  if (nodes.length === 4) return;
  nodes.push(NewContext.pushProvider(contexts[context], nodes.length + 1));
  views.push(read());
};

export const pop = () => {
  const node = nodes[activeNode() - 1];
  if (node !== undefined) NewContext.popProvider(node.context);
};

export const switchTo = (node: 0 | 1 | 2 | 3 | 4) => {
  if (node <= nodes.length) NewContext.switchContext(node === 0 ? null : nodes[node - 1]);
};

/** @refines ./Context.tla */
export const refinesContext = () => ({
  parents: nodes.map(node => nodes.indexOf(node.parent) + 1),
  owners: nodes.map(node => contexts.indexOf(node.context) + 1),
  active: activeNode(),
  hidden: nodes.map(node => node.parentValue),
  views: views.map(view => [...view]),
  current: read(),
});
