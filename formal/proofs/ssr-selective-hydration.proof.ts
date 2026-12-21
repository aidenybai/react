/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

let shellHydrated: boolean = false;
let htmlArrived: boolean = false;
let boundaryHydrated: boolean = false;
let forcedClientRender: boolean = false;
let domMatchesClient: boolean = false;
let queuedEvents: number = 0;
let replayedEvents: number = 0;
let totalEvents: number = 0;

export function hydrateShell(): void {
  if (!shellHydrated) {
    shellHydrated = true;
  }
}

export function streamHtmlChunk(): void {
  if (!htmlArrived) {
    htmlArrived = true;
  }
}

export function userClickBoundary(): void {
  totalEvents = totalEvents + 1;
  if (boundaryHydrated) {
    replayedEvents = replayedEvents + 1;
  } else {
    queuedEvents = queuedEvents + 1;
  }
}

export function hydrateBoundaryClean(): void {
  if (shellHydrated && htmlArrived && !boundaryHydrated) {
    boundaryHydrated = true;
    forcedClientRender = false;
    domMatchesClient = true;
    replayedEvents = replayedEvents + queuedEvents;
    queuedEvents = 0;
  }
}

export function hydrateBoundaryMismatchRecover(): void {
  if (shellHydrated && htmlArrived && !boundaryHydrated) {
    boundaryHydrated = true;
    forcedClientRender = true;
    domMatchesClient = true;
    replayedEvents = replayedEvents + queuedEvents;
    queuedEvents = 0;
  }
}

export function eventConservation(): boolean {
  return (
    queuedEvents >= 0 &&
    replayedEvents >= 0 &&
    totalEvents >= 0 &&
    queuedEvents + replayedEvents === totalEvents
  );
}

export function shellAndStreamBeforeHydration(): boolean {
  if (boundaryHydrated) {
    return shellHydrated && htmlArrived && domMatchesClient && queuedEvents === 0;
  }
  return replayedEvents === 0 && !forcedClientRender;
}
