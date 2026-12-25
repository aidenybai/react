// @mutant eslint-plugin-react-hooks/src/rules/RulesOfHooks.js :: paths += countPathsToEnd(nextSegment, pathList); => paths = countPathsToEnd(nextSegment, pathList);
// @mutant eslint-plugin-react-hooks/src/rules/RulesOfHooks.js :: countPathsFromStart(segment) * countPathsToEnd(segment); => countPathsToEnd(segment);
import {check} from '../../src/World.ts';
import {getChildren, lint, type Node} from '../../src/rules-of-hooks.ts';

/** `skip` is a branch that returns. A hook has a node of its own at each place. */
type Atom = 'none' | 'hook' | 'return' | 'throw' | 'break' | 'skip' | 'maybe' | 'call';
type Construct =
  | ('if' | 'while' | 'do' | 'for' | 'forIn' | 'forOf' | 'switch' | 'label')
  | ('tryCatch' | 'tryFinally' | 'and' | 'conditional');

const identifier = (name: string): Node => ({type: 'Identifier', name});
const call = (name: string): Node => ({
  type: 'CallExpression',
  callee: identifier(name),
  arguments: [],
  optional: false,
});
const statement = (expression: Node): Node => ({type: 'ExpressionStatement', expression});
const block = (body: ReadonlyArray<Node>): Node => ({type: 'BlockStatement', body: [...body]});
const conditional = (consequent: Node, alternate: Node | null): Node => ({
  type: 'IfStatement',
  test: identifier('test'),
  consequent,
  alternate,
});

/** A `break` in a block with a label needs its name. */
const makeAtom = (atom: Atom, label: Node = null): Array<Node> => {
  if (atom === 'none') return [];
  if (atom === 'hook') return [statement(call('useHook'))];
  if (atom === 'return') return [{type: 'ReturnStatement', argument: null}];
  if (atom === 'throw') return [{type: 'ThrowStatement', argument: identifier('error')}];
  if (atom === 'break') return [{type: 'BreakStatement', label}];
  if (atom === 'call') return [statement(call('load'))];
  if (atom === 'skip') return [conditional(block(makeAtom('return')), null)];
  return [conditional(block(makeAtom('hook')), null)];
};

const makeConstruct = (construct: Construct, first: Atom, second: Atom): Node => {
  const test = identifier('test');
  const label = construct === 'label' ? identifier('own') : null;
  const [one, two] = [makeAtom(first, label), makeAtom(second, label)];
  if (construct === 'if') return conditional(block(one), block(two));
  if (construct === 'while') return {type: 'WhileStatement', test, body: block([...one, ...two])};
  if (construct === 'do') return {type: 'DoWhileStatement', test, body: block([...one, ...two])};
  if (construct === 'for') {
    const body = block([...one, ...two]);
    return {type: 'ForStatement', init: null, test, update: identifier('update'), body};
  }
  if (construct === 'label') {
    return {type: 'LabeledStatement', label, body: block([conditional(block(one), null), ...two])};
  }
  if (construct === 'tryCatch') {
    const handler = {type: 'CatchClause', param: null, body: block(two)};
    return {type: 'TryStatement', block: block(one), handler, finalizer: null};
  }
  if (construct === 'tryFinally') {
    return {type: 'TryStatement', block: block(one), handler: null, finalizer: block(two)};
  }
  if (construct === 'forOf' || construct === 'forIn') {
    const body = block([...one, ...two]);
    return {
      type: construct === 'forIn' ? 'ForInStatement' : 'ForOfStatement',
      left: identifier('item'),
      right: identifier('items'),
      body,
    };
  }
  if (construct === 'switch') {
    const cases = [one, two].map(consequent => ({type: 'SwitchCase', test, consequent}));
    return {type: 'SwitchStatement', discriminant: identifier('value'), cases};
  }
  const right = first === 'hook' ? call('useHook') : identifier('right');
  if (construct === 'and') {
    return statement({type: 'LogicalExpression', operator: '&&', left: test, right});
  }
  const alternate = second === 'hook' ? call('useHook') : identifier('left');
  return statement({type: 'ConditionalExpression', test, consequent: right, alternate});
};

type End = 'next' | 'return' | 'throw' | 'break';
/** The ways through a node: how it ends, and how often it calls `hook`, where 2 is more than once. */
type Ways = ReadonlyArray<readonly [End, number]>;

const unique = (ways: Ways): Ways => {
  const seen = new Set<string>();
  return ways.filter(way => !seen.has(way.join()) && seen.add(way.join()));
};
const then = (ways: Ways, next: Ways): Ways =>
  unique(
    ways.flatMap(
      ([end, count]): Ways =>
        end === 'next'
          ? next.map(([last, more]) => [last, Math.min(2, count + more)] as const)
          : [[end, count]],
    ),
  );
const NEXT: Ways = [['next', 0]];

const getWays = (node: Node, hook: Node): Ways => {
  const all = (nodes: ReadonlyArray<Node>) =>
    nodes.reduce<Ways>((ways, own) => then(ways, getWays(own, hook)), NEXT);
  const stop = (ways: Ways): Ways =>
    unique(ways.map(([end, count]) => [end === 'break' ? 'next' : end, count] as const));
  // A call may throw, after a hook has done its work.
  if (node === hook)
    return [
      ['next', 1],
      ['throw', 1],
    ];
  if (node.type === 'CallExpression')
    return [
      ['next', 0],
      ['throw', 0],
    ];
  if (node.type === 'TryStatement') {
    const ways = getWays(node.block, hook);
    if (node.handler !== null) {
      const caught = getWays(node.handler.body, hook);
      return unique(
        ways.flatMap(
          ([end, count]): Ways =>
            end === 'throw' ? then([['next', count]], caught) : [[end, count]],
        ),
      );
    }
    // The end of the `finally` block wins, unless it just goes on.
    const last = getWays(node.finalizer, hook);
    return unique(
      ways.flatMap(
        ([end, count]): Ways =>
          last.map(
            ([own, more]) => [own === 'next' ? end : own, Math.min(2, count + more)] as const,
          ),
      ),
    );
  }
  if (node.type === 'LabeledStatement') return stop(getWays(node.body, hook));
  if (node.type === 'ReturnStatement') return [['return', 0]];
  if (node.type === 'ThrowStatement') return [['throw', 0]];
  if (node.type === 'BreakStatement') return [['break', 0]];
  if (node.type === 'IfStatement' || node.type === 'ConditionalExpression') {
    const alternate = node.alternate === null ? NEXT : getWays(node.alternate, hook);
    return unique([...getWays(node.consequent, hook), ...alternate]);
  }
  if (node.type === 'LogicalExpression') return unique([...NEXT, ...getWays(node.right, hook)]);
  if (node.type === 'SwitchStatement') {
    const [one, two] = node.cases.map((own: Node) => all(own.consequent));
    return stop(unique([...then(one, two), ...two, ...NEXT]));
  }
  if (/^(While|DoWhile|For|ForIn|ForOf)Statement/.test(node.type)) {
    const body = getWays(node.body, hook);
    const isFirstSure = node.type === 'DoWhileStatement';
    const twice = then(body, unique([...NEXT, ...body]));
    return stop(isFirstSure ? twice : unique([...NEXT, ...twice]));
  }
  return all(getChildren(node));
};

const findHooks = (node: Node): Array<Node> => [
  ...(node.callee?.name === 'useHook' ? [node] : []),
  ...getChildren(node).flatMap(findHooks),
];

/** The rule reports a hook just when some render that ends doesn't call it exactly once. */
export const reportsConditionalHooks = (
  before: 'none' | 'skip' | 'throw',
  construct: Construct,
  first: Atom,
  second: Atom,
  after: 'none' | 'hook',
) => {
  // Only a loop or a switch has a `break`, and only a statement has the other atoms.
  if (/^(if|try)/.test(construct) && (first === 'break' || second === 'break')) return;
  const isExpression = construct === 'and' || construct === 'conditional';
  if (isExpression && ![first, second].every(own => own === 'none' || own === 'hook')) return;
  const leaves = (atom: Atom) => atom === 'return' || atom === 'throw' || atom === 'break';
  // See repros/bugs/compiler-hook-after-finally.ts.
  const isEarly = (atom: Atom) => atom === 'return' || atom === 'skip';
  if (construct === 'tryFinally' && isEarly(first) && after === 'hook') return;
  // See repros/bugs/compiler-hook-after-one-pass.ts: no pass of the loop comes to its end.
  if (construct === 'for' && (leaves(first) || leaves(second))) return;
  const start =
    before === 'throw' ? [conditional(block(makeAtom('throw')), null)] : makeAtom(before);
  const body = block([...start, makeConstruct(construct, first, second), ...makeAtom(after)]);
  const component = {
    type: 'FunctionDeclaration',
    id: identifier('Component'),
    params: [],
    body,
    async: false,
  };
  const reports = lint({type: 'Program', body: [component]});
  for (const hook of findHooks(body)) {
    const ways = getWays(body, hook);
    // The rule says nothing about code that never runs.
    if (ways.every(([, count]) => count === 0)) continue;
    const isWrong = ways.some(([end, count]) => end !== 'throw' && count !== 1);
    const isReported = reports.has(hook.callee);
    check(isReported || !isWrong, 'misses a hook');
    // It reports each hook in a `do` loop, also when the first pass always leaves the loop. The docs
    // allow no hook in a `finally`, and an empty `try` counts as one that may throw.
    const isStrict = construct === 'do' || /^try/.test(construct);
    check(!isReported || isWrong || isStrict, 'reports a right hook');
  }
};
