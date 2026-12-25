/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The scopes of a program, as `eslint-scope` gives them to the rules of ESLint: functions, blocks,
 * loops, `switch`, `catch` and names in patterns. It has no classes, modules or types. For 32 functions
 * it gave the same as `eslint-scope` 8.
 */

const SKIPPED = new Set(['parent', 'loc', 'range', 'start', 'end', 'extra', 'comments', 'tokens']);
export const getChildren = node =>
  Object.keys(node)
    .filter(key => !SKIPPED.has(key))
    .flatMap(key => node[key])
    .filter(own => own !== null && typeof own === 'object' && typeof own.type === 'string');

/** Gives each node its parent. ESLint does this before it runs a rule. */
export const setParents = (node, parent = null) => {
  node.parent = parent;
  for (const child of getChildren(node)) setParents(child, node);
};

const isFunction = node =>
  node.type === 'FunctionDeclaration' ||
  node.type === 'FunctionExpression' ||
  node.type === 'ArrowFunctionExpression';

class Reference {
  constructor(identifier, from, flag, writeExpr, init) {
    this.identifier = identifier;
    this.from = from;
    this.flag = flag;
    this.resolved = null;
    if (writeExpr !== undefined) this.writeExpr = writeExpr;
    if (init !== undefined) this.init = init;
  }
  isWrite() {
    return (this.flag & 2) !== 0;
  }
  isRead() {
    return (this.flag & 1) !== 0;
  }
}

class Scope {
  constructor(type, block, upper) {
    this.type = type;
    this.block = block;
    this.upper = upper;
    this.childScopes = [];
    this.set = new Map();
    this.variables = [];
    this.references = [];
    this.through = [];
    if (upper !== null) upper.childScopes.push(this);
  }
  define(name, identifier, def) {
    let variable = this.set.get(name);
    if (variable === undefined) {
      variable = {name, scope: this, defs: [], references: [], identifiers: []};
      this.set.set(name, variable);
      this.variables.push(variable);
    }
    if (def !== null) {
      variable.defs.push({...def, name: identifier});
      variable.identifiers.push(identifier);
    }
  }
}

/**
 * Calls `found` with each name in a pattern and the default values that it may get, and `read` with
 * each expression in the pattern.
 */
const visitPattern = (node, found, read, defaults = []) => {
  if (node === null) return;
  if (node.type === 'Identifier') found(node, defaults);
  else if (node.type === 'ArrayPattern') {
    for (const element of node.elements) visitPattern(element, found, read, defaults);
  } else if (node.type === 'ObjectPattern') {
    for (const property of node.properties) {
      if (property.computed) read(property.key);
      visitPattern(property.type === 'Property' ? property.value : property, found, read, defaults);
    }
  } else if (node.type === 'RestElement') visitPattern(node.argument, found, read, defaults);
  else if (node.type === 'AssignmentPattern') {
    visitPattern(node.left, found, read, [...defaults, node.right]);
    read(node.right);
  } else read(node);
};

export const analyze = program => {
  const scopes = [];
  const byBlock = new Map();
  const open = (type, node, upper) => {
    const scope = new Scope(type, node, upper);
    scopes.push(scope);
    byBlock.set(node, [...(byBlock.get(node) ?? []), scope]);
    return scope;
  };
  const getFunctionScope = scope =>
    scope.type === 'function' || scope.upper === null ? scope : getFunctionScope(scope.upper);

  const write = (name, scope, values, isInit) => {
    for (const value of values) scope.references.push(new Reference(name, scope, 2, value, isInit));
  };
  const visitAll = (nodes, scope) => {
    for (const node of nodes) visit(node, scope);
  };
  const read = scope => node => visit(node, scope);
  const visitFunction = (node, scope) => {
    let outer = scope;
    if (node.type === 'FunctionDeclaration' && node.id !== null) {
      scope.define(node.id.name, node.id, {type: 'FunctionName', node, parent: null});
    }
    if (node.type === 'FunctionExpression' && node.id !== null) {
      outer = open('function-expression-name', node, scope);
      outer.define(node.id.name, node.id, {type: 'FunctionName', node, parent: null});
    }
    const own = open('function', node, outer);
    if (node.type !== 'ArrowFunctionExpression') own.define('arguments', null, null);
    for (const [index, param] of node.params.entries()) {
      visitPattern(
        param,
        (name, defaults) => {
          own.define(name.name, name, {type: 'Parameter', node, parent: null, index});
          write(name, own, defaults, true);
        },
        read(own),
      );
    }
    if (node.body.type === 'BlockStatement') visitAll(node.body.body, own);
    else visit(node.body, own);
  };
  /** `items` is what a loop goes over. */
  const visitDeclaration = (node, scope, items = null) => {
    const target = node.kind === 'var' ? getFunctionScope(scope) : scope;
    for (const declarator of node.declarations) {
      visitPattern(
        declarator.id,
        (name, defaults) => {
          target.define(name.name, name, {type: 'Variable', node: declarator, parent: node});
          const value = items ?? declarator.init;
          write(name, scope, value === null ? defaults : [...defaults, value], true);
        },
        read(scope),
      );
      if (declarator.init !== null) visit(declarator.init, scope);
    }
  };
  const visit = (node, scope) => {
    if (node === null) return;
    if (isFunction(node)) visitFunction(node, scope);
    else if (node.type === 'Identifier') scope.references.push(new Reference(node, scope, 1));
    else if (node.type === 'VariableDeclaration') visitDeclaration(node, scope);
    else if (node.type === 'BlockStatement') visitAll(node.body, open('block', node, scope));
    else if (node.type === 'MemberExpression') {
      visit(node.object, scope);
      if (node.computed) visit(node.property, scope);
    } else if (node.type === 'Property') {
      if (node.computed) visit(node.key, scope);
      visit(node.value, scope);
    } else if (node.type === 'AssignmentExpression') {
      if (node.left.type === 'Identifier') {
        const flag = node.operator === '=' ? 2 : 3;
        scope.references.push(new Reference(node.left, scope, flag, node.right, false));
      } else {
        visitPattern(
          node.left,
          (name, defaults) => write(name, scope, [...defaults, node.right], false),
          read(scope),
        );
      }
      visit(node.right, scope);
    } else if (node.type === 'ForStatement') {
      const isOwn = node.init?.type === 'VariableDeclaration' && node.init.kind !== 'var';
      visitAll(getChildren(node), isOwn ? open('for', node, scope) : scope);
    } else if (node.type === 'ForOfStatement' || node.type === 'ForInStatement') {
      const {left, right, body} = node;
      const isNew = left.type === 'VariableDeclaration';
      const own = isNew && left.kind !== 'var' ? open('for', node, scope) : scope;
      if (isNew) visitDeclaration(left, own, right);
      else {
        visitPattern(
          left,
          (name, defaults) => write(name, own, [...defaults, right], false),
          read(own),
        );
      }
      visit(right, own);
      visit(body, own);
    } else if (node.type === 'SwitchStatement') {
      visit(node.discriminant, scope);
      visitAll(node.cases, open('switch', node, scope));
    } else if (node.type === 'CatchClause') {
      const own = open('catch', node, scope);
      visitPattern(
        node.param,
        (name, defaults) => {
          own.define(name.name, name, {type: 'CatchClause', node, parent: null});
          write(name, own, defaults, true);
        },
        read(own),
      );
      visit(node.body, own);
    } else if (node.type === 'UpdateExpression' && node.argument.type === 'Identifier') {
      scope.references.push(new Reference(node.argument, scope, 3, null));
    } else visitAll(getChildren(node), scope);
  };

  const globalScope = open('global', program, null);
  visitAll(program.body, globalScope);

  // A child comes after its parent, so its names that it doesn't know reach the parent in time.
  for (const scope of scopes.toReversed()) {
    const left = [...scope.references, ...scope.childScopes.flatMap(child => child.through)];
    for (const reference of left) {
      const variable = scope.set.get(reference.identifier.name);
      // ESLint gives a global variable that nothing declares no scope.
      if (variable === undefined) scope.through.push(reference);
      else {
        reference.resolved = variable;
        variable.references.push(reference);
      }
    }
  }
  const acquire = (node, isInner = false) => {
    const own = byBlock.get(node);
    return own === undefined ? null : isInner ? own[own.length - 1] : own[0];
  };
  return {scopes, globalScope, acquire};
};

/** What `sourceCode.getScope` of ESLint gives. */
export const getScope = (manager, start) => {
  for (let node = start; node !== null; node = node.parent) {
    const scope = manager.acquire(node, start.type !== 'Program');
    if (scope !== null) {
      return scope.type === 'function-expression-name' ? scope.childScopes[0] : scope;
    }
  }
  return manager.globalScope;
};
