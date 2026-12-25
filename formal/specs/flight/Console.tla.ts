// @mutant react-server/src/ReactServerConsoleConfigServer.js :: if (unbadgedFormat[0] === ' ') { => if (false) {
// @mutant react-client/src/ReactClientConsoleConfigBrowser.js :: badgeFormat + ' ' + newArgs[offset], => badgeFormat + newArgs[offset],
import {check} from '../../src/World.ts';
import {calls} from '../../host/dev.js';
import * as BrowserClient from '../../.source/flight-client-dev/packages/react-client/src/ReactClientConsoleConfigBrowser.js';
import * as PlainClient from '../../.source/flight-client-dev/packages/react-client/src/ReactClientConsoleConfigPlain.js';
import * as ServerClient from '../../.source/flight-client-dev/packages/react-client/src/ReactClientConsoleConfigServer.js';
import * as BrowserServer from '../../.source/flight-server-dev/packages/react-server/src/ReactServerConsoleConfigBrowser.js';
import * as PlainServer from '../../.source/flight-server-dev/packages/react-server/src/ReactServerConsoleConfigPlain.js';
import * as ServerServer from '../../.source/flight-server-dev/packages/react-server/src/ReactServerConsoleConfigServer.js';

/**
 * A client replays a log with the name of its server in a badge, and a server that
 * hears this replay takes the badge off again: it finds the name, and the arguments
 * as they were. The console gets all arguments after the badge. A log without a badge
 * is left as it is.
 *
 * What is left out is the first argument that isn't a string, which gets an empty text
 * before it: `repros/bugs/flight-replayed-log.ts`. And the plain badge, which only
 * custom builds and the one for Bun have, with more arguments than the first: taking
 * it off takes two of them along.
 */
type Host = 'browser' | 'server' | 'plain';
type Method = 'log' | 'error' | 'assert' | 'dir' | 'table';
const hosts: Record<Host, {client: any; server: any}> = {
  browser: {client: BrowserClient, server: BrowserServer},
  server: {client: ServerClient, server: ServerServer},
  plain: {client: PlainClient, server: PlainServer},
};
const texts = {empty: '', text: 'a', space: ' a', format: '%s and %c', badge: '%c%s%c'};
const values = [1, {a: 1}, undefined];

export const replay = (host: Host, method: Method, text: keyof typeof texts, count: 0 | 1 | 3) => {
  if (host === 'plain' && count > 0) return;
  const {client, server} = hosts[host];
  const args = [...(method === 'assert' ? [false] : []), texts[text], ...values.slice(0, count)];
  client.bindToConsole(method, args, 'Edge')();
  // Taken out, so that each case starts from the same state.
  const all = calls.splice(0) as Array<Array<unknown>>;
  const [[called, ...given]] = all;
  check(all.length === 1 && called === method, 'calls the method once');
  const hasBadge = method !== 'dir' && method !== 'table';
  check(given.includes(' Edge ') === hasBadge, 'has the name if the method can have a badge');
  check(server.unbadgeConsole(method, given) === (hasBadge ? 'Edge' : null), 'finds the name');
  check(
    given.length === args.length && given.every((arg, index) => arg === args[index]),
    'gives the arguments back',
  );
  check(server.unbadgeConsole(method, given) === null, 'leaves other logs alone');
};
