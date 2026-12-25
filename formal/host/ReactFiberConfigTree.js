/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The host of `ReactFiberConfig.js`, for checks of what the render phase does
 * over time: its timers are the timers of `World.ts`, it knows the namespace of
 * each instance, and it is as strict as the DOM about where a node is.
 */
export * from './ReactFiberConfig.js';

export const scheduleTimeout = (callback, delay) => setTimeout(callback, delay);
export const cancelTimeout = id => clearTimeout(id);

/** As in the DOM: `svg` starts a namespace, and `foreignObject` leaves it. */
export const getRootHostContext = () => 'html';
export const getChildHostContext = (parentContext, type) =>
  type === 'svg' ? 'svg' : type === 'foreignObject' ? 'html' : parentContext;

export function createInstance(type, props, _root, hostContext) {
  return {
    kind: 'element',
    type,
    value: props.value !== undefined ? props.value : null,
    text: shouldSetTextContent(type, props) ? '' + props.children : null,
    namespace: type === 'svg' ? 'svg' : hostContext,
    hidden: false,
    children: [],
  };
}

/** Without a number for each node: a counter would make each render a new state. */
export function createTextInstance(text) {
  return {kind: 'text', text, hidden: false};
}

export function shouldSetTextContent(_type, props) {
  return typeof props.children === 'string' || typeof props.children === 'number';
}

export function commitUpdate(instance, type, _oldProps, newProps) {
  instance.value = newProps.value !== undefined ? newProps.value : null;
  if (shouldSetTextContent(type, newProps)) instance.text = '' + newProps.children;
}

export function resetTextContent(instance) {
  instance.text = null;
}

export function unhideInstance(instance) {
  instance.hidden = false;
}

/** What a model wants to know when it happens. */
export const observer = {inserted: null};

const take = (parent, child) => {
  const index = parent.children.indexOf(child);
  if (index === -1) throw new Error('The node to be removed is not a child of this node');
  parent.children.splice(index, 1);
};

/** A node has one parent: to insert it again moves it. */
export function appendChild(parent, child) {
  if (parent.children.includes(child)) take(parent, child);
  parent.children.push(child);
  if (observer.inserted !== null) observer.inserted(parent, child);
}
export const appendChildToContainer = appendChild;

export function insertBefore(parent, child, beforeChild) {
  if (parent.children.includes(child)) take(parent, child);
  const index = parent.children.indexOf(beforeChild);
  if (index === -1) throw new Error('The node before which to insert is not a child of this node');
  parent.children.splice(index, 0, child);
  if (observer.inserted !== null) observer.inserted(parent, child);
}
export const insertInContainerBefore = insertBefore;

export const removeChild = take;
export const removeChildFromContainer = take;
