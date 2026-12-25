// @mutant react-client/src/ReactFlightClientDevToolsHook.js :: if (!hook.supportsFlight) { => if (false) {
import {check} from '../../src/World.ts';
import {calls} from '../../host/dev.js';
import {injectInternals} from '../../.source/flight-client-dev/packages/react-client/src/ReactFlightClientDevToolsHook.js';

/**
 * A client tells the DevTools about itself if they are there, aren't turned off and know
 * about Flight. It never throws, and says whether the page has real DevTools, which
 * have `checkDCE`, unlike the hook of Fast Refresh.
 */
const key = '__REACT_DEVTOOLS_GLOBAL_HOOK__';
export const inject = (
  hasHook: boolean,
  isDisabled: boolean,
  supportsFlight: boolean,
  isReal: boolean,
  throws: boolean,
) => {
  const injected: Array<unknown> = [];
  calls.length = 0;
  const hook = {
    isDisabled,
    supportsFlight,
    checkDCE: isReal ? () => {} : undefined,
    inject: (internals: unknown) => {
      injected.push(internals);
      if (throws) throw new Error('hook');
    },
  };
  Object.assign(globalThis, {[key]: hasHook ? hook : undefined});
  const internals = {version: '1'};
  const result = injectInternals(internals as any);
  const isAsked = hasHook && !isDisabled && supportsFlight;
  check(injected.length === (isAsked ? 1 : 0), 'injects once');
  check(!isAsked || injected[0] === internals, 'gives the internals');
  check(result === (hasHook && (!isAsked || isReal)), 'says whether there are DevTools');
  check(calls.length === (isAsked && throws ? 1 : 0), 'reports what the hook throws');
};
