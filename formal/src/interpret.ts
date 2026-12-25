/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * Runs the syntax tree that `@babel/parser` and React Compiler make, with JSX. `new Function` takes
 * tla-ts more than a minute once the compiler is loaded. `specs/compiler/fuzz.ts` checks that both
 * give the same.
 */
type Node = any;

/** Stands for a `let` or `const` before its line. */
const EARLY = Symbol('early');

class Scope {
  readonly names = new Map<string, unknown>();
  readonly outer: Scope | null;
  constructor(outer: Scope | null) {
    this.outer = outer;
  }
  find(name: string): Map<string, unknown> {
    for (let scope: Scope | null = this; scope !== null; scope = scope.outer) {
      if (scope.names.has(name)) return scope.names;
    }
    throw new ReferenceError(`${name} is not defined`);
  }
  get(name: string): unknown {
    const value = this.find(name).get(name);
    if (value === EARLY) throw new ReferenceError(`${name} is read before its line`);
    return value;
  }
  set(name: string, value: unknown): void {
    this.get(name);
    this.find(name).set(name, value);
  }
}

type End =
  | {readonly type: 'break' | 'continue'; readonly label: string | null}
  | {readonly type: 'return'; readonly value: unknown};

const getNames = (pattern: Node): ReadonlyArray<string> => {
  if (pattern === null) return [];
  if (pattern.type === 'Identifier') return [pattern.name];
  if (pattern.type === 'ArrayPattern') return pattern.elements.flatMap(getNames);
  if (pattern.type === 'ObjectPattern') {
    return pattern.properties.flatMap((own: Node) =>
      getNames(own.type === 'ObjectProperty' ? own.value : own),
    );
  }
  return getNames(pattern.type === 'AssignmentPattern' ? pattern.left : pattern.argument);
};

const compute = (operator: string, left: any, right: any): unknown => {
  if (operator === '+') return left + right;
  if (operator === '-') return left - right;
  if (operator === '*') return left * right;
  if (operator === '/') return left / right;
  if (operator === '%') return left % right;
  if (operator === '===') return left === right;
  if (operator === '!==') return left !== right;
  if (operator === '==') return left == right;
  if (operator === '!=') return left != right;
  if (operator === '<') return left < right;
  if (operator === '<=') return left <= right;
  if (operator === '>') return left > right;
  if (operator === '>=') return left >= right;
  if (operator === 'in') return left in right;
  throw new SyntaxError(`${operator} isn't supported`);
};

/** Stands for the rest of an optional chain that has ended. */
const ENDED = Symbol('ended');

const getKey = (node: Node, scope: Scope): any =>
  node.computed
    ? evaluate(node.property ?? node.key, scope)
    : getPlainKey(node.property ?? node.key);
const getPlainKey = (key: Node): string | number =>
  key.type === 'Identifier' ? key.name : key.value;

/** Evaluates a part of an optional chain, which may be `ENDED`. */
const evaluateChain = (node: Node, scope: Scope): any => {
  if (/^(Optional)?MemberExpression$/.test(node.type)) {
    const object = evaluateChain(node.object, scope);
    if (object === ENDED || (node.optional && object == null)) return ENDED;
    return object[getKey(node, scope)];
  }
  if (/^(Optional)?CallExpression$/.test(node.type)) {
    let self: unknown;
    let run: any;
    if (/^(Optional)?MemberExpression$/.test(node.callee.type)) {
      self = evaluateChain(node.callee.object, scope);
      if (self === ENDED || (node.callee.optional && self == null)) return ENDED;
      run = (self as any)[getKey(node.callee, scope)];
    } else run = evaluateChain(node.callee, scope);
    if (run === ENDED || (node.optional && run == null)) return ENDED;
    const args = evaluateList(node.arguments, scope);
    if (typeof run !== 'function') throw new TypeError('not a function');
    return run.apply(self, args);
  }
  return evaluate(node, scope);
};

const evaluateList = (nodes: ReadonlyArray<Node>, scope: Scope): Array<any> => {
  const list: Array<any> = [];
  for (const node of nodes) {
    if (node?.type === 'SpreadElement') list.push(...(evaluate(node.argument, scope) as any));
    else list.push(node === null ? undefined : evaluate(node, scope));
  }
  return list;
};

const makeFunction = (node: Node, scope: Scope): unknown => {
  const isArrow = node.type === 'ArrowFunctionExpression';
  const run = (self: unknown, args: ReadonlyArray<unknown>): unknown => {
    const own = new Scope(scope);
    if (!isArrow) own.names.set('this', self);
    for (const [index, param] of node.params.entries()) {
      if (param.type === 'RestElement') assign(param.argument, args.slice(index), own, true);
      else assign(param, args[index], own, true);
    }
    if (node.body.type !== 'BlockStatement') return evaluate(node.body, own);
    const end = runAll(node.body.body, own);
    return end?.type === 'return' ? end.value : undefined;
  };
  if (isArrow) return (...args: ReadonlyArray<unknown>) => run(undefined, args);
  return function (this: unknown, ...args: ReadonlyArray<unknown>) {
    return run(this, args);
  };
};

/** Gives a value to a pattern, whose names are new or are there already. */
const assign = (pattern: Node, value: any, scope: Scope, isNew: boolean): void => {
  if (pattern === null) return;
  if (pattern.type === 'Identifier') {
    if (isNew) scope.names.set(pattern.name, value);
    else scope.set(pattern.name, value);
  } else if (pattern.type === 'MemberExpression') {
    const object = evaluate(pattern.object, scope) as any;
    object[getKey(pattern, scope)] = value;
  } else if (pattern.type === 'AssignmentPattern') {
    const own = value === undefined ? evaluate(pattern.right, scope) : value;
    assign(pattern.left, own, scope, isNew);
  } else if (pattern.type === 'ArrayPattern') {
    const values = [...value];
    for (const [index, element] of pattern.elements.entries()) {
      if (element?.type === 'RestElement') {
        assign(element.argument, values.slice(index), scope, isNew);
      } else assign(element, values[index], scope, isNew);
    }
  } else if (pattern.type === 'ObjectPattern') {
    const rest = {...value};
    for (const property of pattern.properties) {
      if (property.type === 'RestElement') assign(property.argument, rest, scope, isNew);
      else {
        const key = getKey(property, scope);
        delete rest[key];
        assign(property.value, value[key], scope, isNew);
      }
    }
  } else throw new SyntaxError(`${pattern.type} isn't supported`);
};

const evaluateElement = (node: Node, scope: Scope): unknown => {
  const make = scope.get('h') as (...args: ReadonlyArray<unknown>) => unknown;
  const children = node.children.flatMap((child: Node) => {
    if (child.type === 'JSXText') return child.value.trim() === '' ? [] : [child.value];
    if (child.type !== 'JSXExpressionContainer') return [evaluate(child, scope)];
    return child.expression.type === 'JSXEmptyExpression'
      ? []
      : [evaluate(child.expression, scope)];
  });
  if (node.type === 'JSXFragment') return make('', null, ...children);
  const {name} = node.openingElement.name;
  const attributes = node.openingElement.attributes.map((own: Node) => [
    own.name.name,
    evaluate(own.value.type === 'JSXExpressionContainer' ? own.value.expression : own.value, scope),
  ]);
  const type = /^[a-z]/.test(name) ? name : scope.get(name);
  return make(type, attributes.length === 0 ? null : Object.fromEntries(attributes), ...children);
};

const evaluate = (node: Node, scope: Scope): unknown => {
  switch (node.type) {
    case 'Identifier':
      return node.name === 'undefined' ? undefined : scope.get(node.name);
    case 'ThisExpression':
      return scope.get('this');
    case 'NumericLiteral':
    case 'StringLiteral':
    case 'BooleanLiteral':
      return node.value;
    case 'NullLiteral':
      return null;
    case 'RegExpLiteral':
      return new RegExp(node.pattern, node.flags);
    case 'TemplateLiteral':
      return node.quasis
        .map((quasi: Node, index: number) =>
          index === 0
            ? quasi.value.cooked
            : `${evaluate(node.expressions[index - 1], scope)}${quasi.value.cooked}`,
        )
        .join('');
    case 'ArrayExpression':
      return evaluateList(node.elements, scope);
    case 'ObjectExpression': {
      const object: any = {};
      for (const property of node.properties) {
        if (property.type === 'SpreadElement') {
          Object.assign(object, evaluate(property.argument, scope));
        } else if (property.type === 'ObjectMethod') {
          object[getKey(property, scope)] = makeFunction(property, scope);
        } else object[getKey(property, scope)] = evaluate(property.value, scope);
      }
      return object;
    }
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
      return makeFunction(node, scope);
    case 'JSXElement':
    case 'JSXFragment':
      return evaluateElement(node, scope);
    case 'MemberExpression':
    case 'OptionalMemberExpression':
    case 'CallExpression':
    case 'OptionalCallExpression': {
      const value = evaluateChain(node, scope);
      return value === ENDED ? undefined : value;
    }
    case 'NewExpression':
      return new (evaluate(node.callee, scope) as any)(...evaluateList(node.arguments, scope));
    case 'ParenthesizedExpression':
      return evaluate(node.expression, scope);
    case 'SequenceExpression':
      return node.expressions.map((own: Node) => evaluate(own, scope)).at(-1);
    case 'ConditionalExpression':
      return evaluate(evaluate(node.test, scope) ? node.consequent : node.alternate, scope);
    case 'LogicalExpression': {
      const left = evaluate(node.left, scope);
      if (node.operator === '&&') return left ? evaluate(node.right, scope) : left;
      if (node.operator === '||') return left ? left : evaluate(node.right, scope);
      return left ?? evaluate(node.right, scope);
    }
    case 'BinaryExpression':
      return compute(node.operator, evaluate(node.left, scope), evaluate(node.right, scope));
    case 'UnaryExpression': {
      if (node.operator === 'delete') {
        const object = evaluate(node.argument.object, scope) as any;
        return delete object[getKey(node.argument, scope)];
      }
      const value = evaluate(node.argument, scope) as any;
      if (node.operator === '!') return !value;
      if (node.operator === '-') return -value;
      if (node.operator === '+') return +value;
      if (node.operator === 'typeof') return typeof value;
      return undefined;
    }
    case 'UpdateExpression': {
      const before = Number(evaluate(node.argument, scope));
      const after = node.operator === '++' ? before + 1 : before - 1;
      assign(node.argument, after, scope, false);
      return node.prefix ? after : before;
    }
    case 'AssignmentExpression': {
      const right = () => evaluate(node.right, scope);
      const value =
        node.operator === '='
          ? right()
          : compute(node.operator.slice(0, -1), evaluate(node.left, scope), right());
      assign(node.left, value, scope, false);
      return value;
    }
    default:
      throw new SyntaxError(`${node.type} isn't supported`);
  }
};

const declare = (node: Node, scope: Scope, value?: {readonly own: unknown}): void => {
  for (const {id, init} of node.declarations) {
    if (value === undefined && init == null && node.kind === 'var') continue;
    assign(id, value === undefined ? init && evaluate(init, scope) : value.own, scope, true);
  }
};

/** Runs statements in a scope of their own. A function can be called before its line. */
const runAll = (nodes: ReadonlyArray<Node>, scope: Scope): End | undefined => {
  for (const node of nodes) {
    if (node.type === 'FunctionDeclaration') {
      scope.names.set(node.id.name, makeFunction(node, scope));
    } else if (node.type === 'VariableDeclaration') {
      for (const name of node.declarations.flatMap(({id}: Node) => getNames(id))) {
        scope.names.set(name, node.kind === 'var' ? undefined : EARLY);
      }
    }
  }
  for (const node of nodes) {
    const end = run(node, scope, null);
    if (end !== undefined) return end;
  }
  return undefined;
};

const runLoop = (node: Node, scope: Scope, label: string | null): End | undefined => {
  /** Runs the body. Gives how the loop ends, or `'next'`. */
  const runBody = (own: Scope): End | undefined | 'next' => {
    const end = run(node.body, own, null);
    if (end === undefined || end.type === 'return') return end ?? 'next';
    if (end.label !== null && end.label !== label) return end;
    return end.type === 'break' ? undefined : 'next';
  };
  if (node.type === 'ForOfStatement' || node.type === 'ForInStatement') {
    const right = evaluate(node.right, scope) as any;
    const keys = node.type === 'ForOfStatement' ? right : Object.keys(right ?? {});
    for (const own of keys) {
      const inner = new Scope(scope);
      if (node.left.type === 'VariableDeclaration') declare(node.left, inner, {own});
      else assign(node.left, own, inner, false);
      const end = runBody(inner);
      if (end !== 'next') return end;
    }
    return undefined;
  }
  let own = new Scope(scope);
  if (node.type === 'ForStatement' && node.init != null) {
    if (node.init.type === 'VariableDeclaration') declare(node.init, own);
    else evaluate(node.init, own);
  }
  for (let isFirst = true; ; isFirst = false) {
    const isSure = node.type === 'DoWhileStatement' && isFirst;
    if (!isSure && node.test != null && !evaluate(node.test, own)) return undefined;
    const end = runBody(own);
    if (end !== 'next') return end;
    // A closure keeps the variables of its own turn.
    const next = new Scope(scope);
    for (const [name, value] of own.names) next.names.set(name, value);
    own = next;
    if (node.type === 'ForStatement' && node.update != null) evaluate(node.update, own);
  }
};

const run = (node: Node, scope: Scope, label: string | null): End | undefined => {
  switch (node.type) {
    case 'ExpressionStatement':
      evaluate(node.expression, scope);
      return undefined;
    case 'VariableDeclaration':
      declare(node, scope);
      return undefined;
    case 'EmptyStatement':
    case 'FunctionDeclaration':
      return undefined;
    case 'BlockStatement':
      return runAll(node.body, new Scope(scope));
    case 'ReturnStatement':
      return {
        type: 'return',
        value: node.argument == null ? undefined : evaluate(node.argument, scope),
      };
    case 'ThrowStatement':
      throw evaluate(node.argument, scope);
    case 'BreakStatement':
      return {type: 'break', label: node.label?.name ?? null};
    case 'ContinueStatement':
      return {type: 'continue', label: node.label?.name ?? null};
    case 'IfStatement':
      if (evaluate(node.test, scope)) return run(node.consequent, scope, null);
      return node.alternate == null ? undefined : run(node.alternate, scope, null);
    case 'LabeledStatement': {
      const end = run(node.body, scope, node.label.name);
      return end?.type === 'break' && end.label === node.label.name ? undefined : end;
    }
    case 'SwitchStatement': {
      const value = evaluate(node.discriminant, scope);
      const own = new Scope(scope);
      let start = node.cases.findIndex(
        ({test}: Node) => test != null && evaluate(test, own) === value,
      );
      if (start === -1) start = node.cases.findIndex(({test}: Node) => test == null);
      const all = start === -1 ? [] : node.cases.slice(start);
      const end = runAll(
        all.flatMap(({consequent}: Node) => consequent),
        own,
      );
      return end?.type === 'break' && end.label === null ? undefined : end;
    }
    case 'TryStatement': {
      let end: End | undefined;
      try {
        end = run(node.block, scope, null);
      } catch (error) {
        if (node.handler == null) throw error;
        const own = new Scope(scope);
        if (node.handler.param != null) assign(node.handler.param, error, own, true);
        end = runAll(node.handler.body.body, own);
      } finally {
        if (node.finalizer != null) run(node.finalizer, scope, null);
      }
      return end;
    }
    default:
      return runLoop(node, scope, label);
  }
};

/** Runs a program with some globals, and returns a function for each name that it declares. */
export const interpret = (
  program: Node,
  globals: Readonly<Record<string, unknown>>,
): ((name: string) => any) => {
  const scope = new Scope(null);
  for (const [name, value] of Object.entries(globals)) scope.names.set(name, value);
  const own = new Scope(scope);
  runAll(
    program.body
      .filter((node: Node) => node.type !== 'ImportDeclaration')
      .map((node: Node) => (node.type === 'ExportNamedDeclaration' ? node.declaration : node)),
    own,
  );
  return name => own.get(name);
};
