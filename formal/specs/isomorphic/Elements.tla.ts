// @mutant react/src/jsx/ReactJSXElement.js :: !(propName === 'ref' && config.ref === undefined) => true
// @mutant react/src/jsx/ReactJSXElement.js :: if (props[propName] === undefined) { => if (props[propName] == null) {
// @mutant react/src/jsx/ReactJSXElement.js :: let key = element.key; => let key = null;
// @mutant react/src/jsx/ReactJSXElement.js :: const props = assign({}, element.props); => const props = element.props;
import './ConsoleHost.ts';
import * as Elements from '../../.source/client/packages/react/src/jsx/ReactJSXElement.js';
import {type Children, type Key, type Prop, makeLaws} from './ElementLaws.ts';

const {createElement, cloneElement, isValidElement, jsxProd: jsx} = Elements as any;
const laws = makeLaws({isDev: false, jsx, createElement, cloneElement, isValidElement});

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
