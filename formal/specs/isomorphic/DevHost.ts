/**
 * Development builds count the elements that they make, and keep a stack for the
 * first ones. Without an end to the count each element would be another state,
 * so this starts over the limit. Import it before a check that makes elements.
 */
import './ConsoleHost.ts';
import Internals from '../../.source/isomorphic-dev/packages/react/src/ReactSharedInternalsClient.js';

(Internals as any).recentlyCreatedOwnerStacks = Infinity;
