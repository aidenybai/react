/**
 * Two bugs in packages that `package.json` doesn't have, so this isn't in `repros/bugs`.
 * Run it after:
 *
 *   npm i --no-save react-experimental@npm:react@0.0.0-experimental-0572957b-20261221 \
 *     react-is@19.3.0-canary-0572957b-20261221
 *
 * 1. The `react-server` entry of the experimental channel exports `startTransition`, which always
 *    throws "Cannot read properties of undefined (reading 'types')" before it calls the scope: the
 *    internals of the server entry have no `T`. react/react#29753 removed it from the stable server
 *    entry, "as they should only stay in client bundle", and left it in
 *    `ReactServer.experimental.js`.
 * 2. `isValidElementType(React.Activity)` is false: react/react#38384.
 *
 * It exits with 1 while one of them is there, and with 2 without the packages.
 */
import {spawnSync} from 'node:child_process';

const run = (condition: string, code: string) =>
  spawnSync(process.execPath, [`--conditions=${condition}`, '-e', code], {
    cwd: import.meta.dirname,
    encoding: 'utf8',
  });

const server = run(
  'react-server',
  `const {startTransition} = require('react-experimental');
   let isCalled = startTransition === undefined;
   try { isCalled || startTransition(() => { isCalled = true; }); } catch (error) { console.log(String(error)); }
   console.log(isCalled ? 'fixed' : 'bug');`,
);
const types = run(
  'default',
  `const {Activity} = require('react');
   console.log(require('react-is').isValidElementType(Activity) ? 'fixed' : 'bug');`,
);
console.log('startTransition in the server entry:', server.stdout.trim());
console.log('isValidElementType(Activity):', types.stdout.trim());
if (server.status !== 0 || types.status !== 0) process.exitCode = 2;
else if (server.stdout.includes('bug') || types.stdout.includes('bug')) process.exitCode = 1;
