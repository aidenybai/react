// @mutant react/src/jsx/ReactJSXElement.js :: Object.freeze(element.props); => ;
import './DevHost.ts';
import * as Elements from '../../.source/isomorphic-dev/packages/react/src/jsx/ReactJSXElement.js';
import {type Children, type Key, type Prop, makeLaws} from './ElementLaws.ts';

const {
  createElement,
  cloneElement,
  isValidElement,
  jsxProdSignatureRunningInDevWithDynamicChildren: jsx,
} = Elements as any;
const laws = makeLaws({isDev: true, jsx, createElement, cloneElement, isValidElement});
// Each warning comes once, and the check starts after all of them.
for (const ref of ['absent', 'one'] as const) {
  for (const a of ['absent', 'one'] as const) laws.jsxTakesTheKeyOut('text', 'absent', ref, a);
}

export const jsxTakesTheKeyOut = (
  spread: Exclude<Key, 'text' | 'null'>,
  key: Exclude<Key, 'number' | 'empty'>,
  ref: Exclude<Prop, 'two' | 'absent'>,
  a: Exclude<Prop, 'two' | 'null'>,
) => laws.jsxTakesTheKeyOut(spread, key, ref, a);

export const createsWhatJsxDoes = (
  key: Exclude<Key, 'text' | 'undefined'>,
  ref: Exclude<Prop, 'two' | 'absent'>,
  a: Exclude<Prop, 'two' | 'null'>,
  count: Children,
) => laws.createsWhatJsxDoes(key, ref, a, count);

export const usesDefaultProps = (a: Prop, b: Prop) => laws.usesDefaultProps(a, b);

export const clones = (
  key: 'absent' | 'text',
  newKey: Exclude<Key, 'text' | 'number'>,
  ref: 'absent' | 'one',
  newRef: 'undefined' | 'null' | 'two',
  count: Exclude<Children, 1>,
) => laws.clones(key, newKey, ref, newRef, count);

export const clonesToTheSame = (
  key: Exclude<Key, 'text' | 'undefined'>,
  ref: 'absent' | 'one',
  config: 'null' | 'undefined',
) => laws.clonesToTheSame(key, ref, config);

export const freezes = (key: 'absent' | 'text', ref: 'absent' | 'one', count: Children) =>
  laws.freezes(key, ref, count);

export const knowsElements = (kind: 'element' | 'object' | 'null' | 'text' | 'parsed') =>
  laws.knowsElements(kind);

export const rejectsNothing = (value: 'null' | 'undefined') => laws.rejectsNothing(value);
