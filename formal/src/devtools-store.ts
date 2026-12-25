/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A store of React DevTools without a backend: a check sends it the operations
 * that a backend would send.
 */
import './World.ts';
import './devtools-globals.ts';
import Bridge from '../.source/devtools/packages/react-devtools-shared/src/bridge.js';
import Store from '../.source/devtools/packages/react-devtools-shared/src/devtools/store.js';
import {utfEncodeString} from '../.source/devtools/packages/react-devtools-shared/src/utils.js';

const RENDERER_ID = 1;
const FUNCTION = 5;
const ROOT = 11;

/** A component of the page. `owner` is the id of the component that created it, or 0. */
export interface Node {
  readonly id: number;
  readonly name: string;
  readonly owner?: number;
  readonly children?: ReadonlyArray<Node>;
}

export const createStore = (): any => {
  const bridge = new (Bridge as any)({listen: () => () => {}, send: () => {}});
  return new (Store as any)(bridge, {supportsTraceUpdates: false});
};

/** Encodes operations as the renderer interface does: the strings, then the operations. */
export const sendOperations = (
  store: any,
  rootID: number,
  strings: ReadonlyArray<string>,
  operations: ReadonlyArray<number>,
) => {
  const table = strings.flatMap(text => {
    const encoded = (utfEncodeString as any)(text);
    return [encoded.length, ...encoded];
  });
  store.onBridgeOperations([RENDERER_ID, rootID, table.length, ...table, ...operations]);
  // It counts every message. Views compare it, and nothing here reads it.
  store._revision = 0;
  store._revisionSuspense = 0;
};

export const addRoot = (store: any, rootID: number): void =>
  sendOperations(store, rootID, [], [1, rootID, ROOT, 1, 0, 1, 1]);

/** Mounts `node` and everything in it as the last child of `parentID`. */
export const mount = (store: any, rootID: number, parentID: number, node: Node): void => {
  const strings: Array<string> = [];
  const operations: Array<number> = [];
  const add = (current: Node, parent: number) => {
    if (!strings.includes(current.name)) strings.push(current.name);
    operations.push(
      1,
      current.id,
      FUNCTION,
      parent,
      current.owner ?? 0,
      strings.indexOf(current.name) + 1,
      0,
      0,
    );
    current.children?.forEach(child => add(child, current.id));
  };
  add(node, parentID);
  sendOperations(store, rootID, strings, operations);
};

export const reorder = (
  store: any,
  rootID: number,
  parentID: number,
  children: ReadonlyArray<number>,
): void => sendOperations(store, rootID, [], [3, parentID, children.length, ...children]);

/** Unmounts an element and everything in it, children first. */
export const unmount = (store: any, rootID: number, id: number): void => {
  const removed: Array<number> = [];
  const remove = (current: number) => {
    store.getElementByID(current).children.forEach(remove);
    removed.push(current);
  };
  remove(id);
  sendOperations(store, rootID, [], [2, removed.length, ...removed]);
};

export const setErrors = (
  store: any,
  rootID: number,
  id: number,
  errors: number,
  warnings: number,
): void => sendOperations(store, rootID, [], [5, id, errors, warnings]);

/** The ids that the tree view shows, from the top, read from `children` and `isCollapsed` only. */
export const showRows = (store: any): Array<number> => {
  const rows: Array<number> = [];
  const add = (id: number) => {
    const element = store._idToElement.get(id);
    rows.push(id);
    if (!element.isCollapsed) element.children.forEach(add);
  };
  store.roots.forEach((root: number) => store._idToElement.get(root).children.forEach(add));
  return rows;
};
