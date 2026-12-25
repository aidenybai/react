/**
 * Two folders with a `package.json` that has no name, and a module at the same path in both, such
 * as two builds of a library. Node gives each its own state. tla-ts makes the key of a module from
 * the name of its package and the path in it, so it stops with "can't tell the modules ... apart,
 * as both hash to the module key ...". Workaround: a name in each `package.json`, or one build only
 * in a spec.
 */
import * as first from './commit-unnamed-packages/first/counter.js';
import * as second from './commit-unnamed-packages/second/counter.js';

export const increment = () => first.increment();

export const isApart = () => second.read() === 0;
