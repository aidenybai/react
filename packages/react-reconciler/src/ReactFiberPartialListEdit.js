/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow
 */

import type {Fiber} from './ReactInternalTypes';

export const PartialEditDelete = 1;
export const PartialEditAppend = 2;
export const PartialEditPrepend = 3;
export const PartialEditSwap2 = 4;

export type PartialListEdit =
  | {
      kind: 1,
      deleted: Fiber,
      prevBeforeDeleted: Fiber | null,
      afterDeleted: Fiber | null,
    }
  | {
      kind: 2,
      appendHead: Fiber,
      prevTail: Fiber,
    }
  | {
      kind: 3,
      prependHead: Fiber,
      prependTail: Fiber,
      count: number,
    }
  | {
      kind: 4,
      a: Fiber,
      prevA: Fiber | null,
      b: Fiber,
      prevB: Fiber,
    };

const partialListEdits: WeakMap<Fiber, PartialListEdit> = new WeakMap();
let partialListEditCount: number = 0;

export function setPartialListEdit(
  workInProgress: Fiber,
  edit: PartialListEdit,
): void {
  if (!partialListEdits.has(workInProgress)) {
    partialListEditCount++;
  }
  partialListEdits.set(workInProgress, edit);
}

export function getPartialListEdit(fiber: Fiber): PartialListEdit | void {
  return partialListEditCount !== 0 ? partialListEdits.get(fiber) : undefined;
}

export function hasPartialListEdit(fiber: Fiber): boolean {
  return partialListEditCount !== 0 && partialListEdits.has(fiber);
}

export function clearPartialListEdit(fiber: Fiber): void {
  if (partialListEditCount !== 0 && partialListEdits.delete(fiber)) {
    partialListEditCount--;
  }
}
