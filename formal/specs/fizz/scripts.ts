/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Runs the inline scripts of a document as they ship: the strings that Closure made of the instructions. */
import * as Strings from '../../.source/fizz-text/packages/react-dom-bindings/src/server/fizz-instruction-set/ReactDOMFizzInstructionSetInlineCodeStrings.js';

/** Compiled once: that is most of the time that a check takes. */
const shipped = [
  Strings.markShellTime,
  Strings.clientRenderBoundary,
  Strings.completeBoundary,
  Strings.completeBoundaryWithThrottle,
  Strings.completeBoundaryUpgradeToViewTransitions,
  Strings.completeBoundaryWithStyles,
  Strings.completeThrottledBoundaryWithStyles,
  Strings.completeSegment,
].map((string): [string, () => void] => [string, new Function(string) as () => void]);

/** The functions that the scripts share. */
const names = ['$RB', '$RC', '$RG', '$RM', '$RR', '$RS', '$RT', '$RV', '$RX'];

/** Forgets the functions that are there, so that a script which needs one has to bring it. */
export const clear = (): void => {
  for (const name of names) (globalThis as any)[name] = undefined;
};

/**
 * Runs the functions that a script starts with, and then its call. With `isSource`, the functions are the
 * ones of the entries that the strings are built from, which are on `window` already.
 */
export const execute = (code: string, isSource: boolean): void => {
  const outer = globalThis as any;
  let rest = code;
  while (rest !== '') {
    const found = shipped.find(([string]) => rest.startsWith(string));
    const throttle = rest.match(/^\$RG=(\d+);/);
    if (rest.startsWith(';')) rest = rest.slice(1);
    else if (found !== undefined) {
      if (!isSource || found[0] === Strings.markShellTime) found[1]();
      rest = rest.slice(found[0].length);
    } else if (throttle !== null) {
      outer.$RG = Number(throttle[1]);
      rest = rest.slice(throttle[0].length);
    } else {
      const call = rest.match(/^(\$R[CRSX])\((.*)\)$/s);
      if (call === null) throw new Error(`a script with other code: ${rest}`);
      outer[call[1]](...JSON.parse(`[${call[2]}]`));
      return;
    }
  }
};
