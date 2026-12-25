// @mutant react-reconciler/src/ReactFiberHydrationDiffs.js :: return added(indent) + describeTextNode(clientText, maxLength) + '\n'; => return '';
import {hydrateRoot, Host, React, world, type HostNode} from '../../src/commit-dev.ts';
import {parseTree, type TreeNode} from '../../src/commit-trees.ts';

/**
 * The diff in the message of a hydration mismatch. A digit is a text, `s` a `<Suspense>` and a
 * capital letter the same element with a prop. Lines with `+` are what the client has and lines
 * with `-` what the server had.
 */
type Tree =
  | 'a'
  | 'b'
  | 'A'
  | '1'
  | '2'
  | 'ab'
  | 'ba'
  | 'a1'
  | '1a'
  | '2a'
  | 'p(a)'
  | 'p(A)'
  | 'p(b)'
  | 'p(ab)'
  | 'p(1a)'
  | 'p(2a)'
  | 's(a)'
  | 's(b)'
  | 's(1a)';

let messages: Array<string> = [];
console.error = (...values: Array<unknown>) => {
  messages = [...messages, values.join('\n')];
};

const isText = ({type}: TreeNode) => /\d/.test(type);
const getValue = ({type}: TreeNode) => (type === 'A' ? 'new' : undefined);
const toElements = (nodes: ReadonlyArray<TreeNode>): Array<unknown> =>
  nodes.map((node, key) => {
    if (isText(node)) return node.type;
    return React.createElement(
      node.type === 's' ? React.Suspense : node.type.toLowerCase(),
      node.type === 's' ? {key} : {key, value: getValue(node)},
      toElements(node.children),
    );
  });
const toServerNodes = (nodes: ReadonlyArray<TreeNode>): Array<HostNode> =>
  nodes.map(node => {
    if (isText(node)) return Host.createServerNode('text', {text: node.type}, []);
    const children = toServerNodes(node.children);
    if (node.type === 's') return Host.createServerNode('suspense', {}, children);
    const fields = {type: node.type.toLowerCase(), value: getValue(node) ?? null};
    return Host.createServerNode('element', fields, children);
  });

let server = '';
let client = '';
let added: ReadonlyArray<string> = [];
let removed: ReadonlyArray<string> = [];

export const hydrate = (html: Tree, app: Tree) => {
  if (server !== '') return;
  [server, client] = [html, app];
  const root = hydrateRoot(toServerNodes(parseTree(html)), toElements(parseTree(app)));
  world.settle();
  messages = [...messages, ...root.errors.map(({error}) => (error as Error).message)];
  const lines = messages.flatMap(message => {
    const [, diff = ''] = message.split('https://react.dev/link/hydration-mismatch');
    return diff.split('\n');
  });
  const getChanges = (sign: string) =>
    lines
      .filter(line => line.startsWith(`${sign} `))
      .map(line => line.slice(1).trim())
      .map(line =>
        line.startsWith('<') ? line.slice(1).split(/[ >]/)[0].replace('Suspense', 's') : line,
      );
  added = getChanges('+');
  removed = getChanges('-');
};

/**
 * React tells of a mismatch when there is one, and then of something that is different. It lets
 * nodes after the last one of the app be, since another script may have put them into the root.
 */
export const tellsOfAMismatch = () => {
  const isWrong = !server.startsWith(client);
  return messages.length > 0 === isWrong && added.length + removed.length > 0 === isWrong;
};

/** The first difference on each side: a node of that side, or the value of its prop. */
export const showsBothSides = () => {
  const isOf = (change: string, tree: string) =>
    change.startsWith('value=')
      ? tree.includes('A') === (change === 'value="new"')
      : tree.toLowerCase().includes(change);
  return (
    added.every(change => isOf(change, client)) && removed.every(change => isOf(change, server))
  );
};
