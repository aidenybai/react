/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {parse} from '@babel/parser';
import RulesOfHooks from '../.source/hooks-lint/packages/eslint-plugin-react-hooks/src/rules/RulesOfHooks.js';

/** A node of ESTree. */
export type Node = any;

const KEYS: Record<string, ReadonlyArray<string>> = {
  VariableDeclaration: ['declarations'],
  VariableDeclarator: ['id', 'init'],
  ArrowFunctionExpression: ['params', 'body'],
  MemberExpression: ['object', 'property'],
  UpdateExpression: ['argument'],
  UnaryExpression: ['argument'],
  BinaryExpression: ['left', 'right'],
  Program: ['body'],
  FunctionDeclaration: ['id', 'params', 'body'],
  BlockStatement: ['body'],
  ExpressionStatement: ['expression'],
  CallExpression: ['callee', 'arguments'],
  ReturnStatement: ['argument'],
  ThrowStatement: ['argument'],
  IfStatement: ['test', 'consequent', 'alternate'],
  WhileStatement: ['test', 'body'],
  DoWhileStatement: ['body', 'test'],
  ForStatement: ['init', 'test', 'update', 'body'],
  ForInStatement: ['left', 'right', 'body'],
  LabeledStatement: ['label', 'body'],
  BreakStatement: ['label'],
  TryStatement: ['block', 'handler', 'finalizer'],
  CatchClause: ['param', 'body'],
  ForOfStatement: ['left', 'right', 'body'],
  SwitchStatement: ['discriminant', 'cases'],
  SwitchCase: ['test', 'consequent'],
  LogicalExpression: ['left', 'right'],
  ConditionalExpression: ['test', 'consequent', 'alternate'],
};
export const getChildren = (node: Node): Array<Node> =>
  (KEYS[node.type] ?? []).flatMap(key => node[key] ?? []);

/** Does what ESLint does with the visitor of `rules-of-hooks`. Returns the nodes that it reports. */
export const lint = (program: Node): Map<Node, Array<string>> => {
  const reports = new Map<Node, Array<string>>();
  const visitor: any = (RulesOfHooks as any).create({
    settings: {},
    report: ({node, message}: any) => reports.set(node, [...(reports.get(node) ?? []), message]),
    sourceCode: {
      getAllComments: () => [],
      getText: (node: Node) => node.name,
      getScope: () => ({references: []}),
    },
  });
  const visit = (node: Node, parent: Node) => {
    node.parent = parent;
    visitor['*'](node);
    // By name: see repros/gaps/compiler-computed-method.tla.ts.
    if (node.type === 'CallExpression') visitor.CallExpression(node);
    if (node.type === 'Identifier') visitor.Identifier(node);
    if (node.type === 'FunctionDeclaration') visitor.FunctionDeclaration(node);
    for (const child of getChildren(node)) visit(child, node);
    if (node.type === 'CallExpression') visitor['CallExpression:exit'](node);
    visitor['*:exit'](node);
  };
  visit(program, null);
  return reports;
};

/** The names of the hooks that the rule reports in a program. */
export const getNames = (text: string): ReadonlyArray<string> => {
  const {program} = parse(text, {plugins: ['estree']});
  return [...lint(program).keys()].map(node => node.name);
};
