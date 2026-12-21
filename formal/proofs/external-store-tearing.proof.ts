/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

let storeVersion: number = 0;
let renderedSnapshot: number = 0;
let committedSnapshot: number = 0;
let rendering: boolean = false;
let tornCommitObserved: boolean = false;

export function mutateStore(): void {
  storeVersion = storeVersion + 1;
}

export function beginConcurrentRender(): void {
  if (!rendering) {
    renderedSnapshot = storeVersion;
    rendering = true;
  }
}

export function checkAndCommit(): void {
  if (rendering) {
    if (renderedSnapshot === storeVersion) {
      committedSnapshot = renderedSnapshot;
      rendering = false;
    } else {
      renderedSnapshot = storeVersion;
      committedSnapshot = storeVersion;
      rendering = false;
    }
  }
}

export function monotonicVersions(): boolean {
  return (
    storeVersion >= 0 &&
    renderedSnapshot >= 0 &&
    committedSnapshot >= 0 &&
    renderedSnapshot <= storeVersion &&
    committedSnapshot <= storeVersion
  );
}

export function zeroTearingAtCommit(): boolean {
  return !tornCommitObserved;
}
