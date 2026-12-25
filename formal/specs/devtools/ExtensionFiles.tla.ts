// @mutant react-devtools-extensions/src/main/fetchFileWithCaching.js :: pendingFetchRequests.delete(payload.url); => void 0;
// @mutant react-devtools-extensions/src/main/fetchFileWithCaching.js :: payload?.url === url => true
// @mutant react-devtools-extensions/src/background/messageHandlers.js :: case 'fetch-file-with-cache-error': => case 'error':
import {browser, channels} from '../../src/devtools-chrome.ts';
import {deliver, fetchFileWithCaching} from '../../src/devtools-extension.ts';

type Name = 'app' | 'menu';
/** Where the text of a file is. Chrome lists some resources without their text. */
type Place = 'resource' | 'empty resource' | 'network' | 'page' | 'nowhere';

const getAddress = (name: Name) => `https://shop.example/${name}.js`;
const names: ReadonlyArray<Name> = ['app', 'menu'];

/** Where each file is, from the first request on. */
const places: Partial<Record<Name, Place>> = {};
let requests: ReadonlyArray<{readonly name: Name; result: string | null}> = [];

const place = (name: Name, where: Place) => {
  places[name] = where;
  const url = getAddress(name);
  if (where === 'resource' || where === 'empty resource')
    browser.resources.push({
      url,
      getContent: receive => receive(where === 'resource' ? name : null),
    });
  // Then the page is asked too: https://github.com/react/react/pull/37959 is open.
  if (where === 'network')
    browser.entries.push({request: {url}, response: {content: {text: name}}});
};

/** tla-ts leaves out an async step that writes only what other modules own: see repros/gaps/devtools-async-step.tla.ts. */
let isRunning = false;
const settle = async () => {
  isRunning = true;
  for (let job = 0; job < 6; job++) await null;
  isRunning = false;
};

/** DevTools needs a file. The places of the second one add nothing new. */
export const open = async (name: Name, where: Place) => {
  if (requests.length === 3 || requests.filter(request => request.name === name).length === 2)
    return;
  if (places[name] === undefined) {
    if (name === 'menu' && (places.app === undefined || where !== 'page')) return;
    place(name, where);
  } else if (places[name] !== where) return;
  const request: {readonly name: Name; result: string | null} = {name, result: null};
  requests = [...requests, request];
  fetchFileWithCaching(getAddress(name)).then(
    (text: string) => {
      request.result = text;
    },
    () => {
      request.result = 'failed';
    },
  );
  await settle();
};

/**
 * The browser delivers messages.
 * @fair
 */
export const pass = async (channel: 'worker' | 'panel' | 'tab') => {
  if (await deliver(channel)) await settle();
};

/**
 * The network answers in the end, or the request of the page times out.
 * @fair
 */
export const answer = async () => {
  const request = browser.fetches.shift();
  if (request === undefined) return;
  const name = names.find(other => getAddress(other) === request.url)!;
  const isFound = ['network', 'page', 'empty resource'].includes(places[name]!);
  request.succeed({ok: isFound, text: () => Promise.resolve(name)});
  await settle();
};

/** Everybody who asked for a file gets its text, or hears that there is none. */
export const getsFiles = () =>
  requests.every(
    ({name, result}) =>
      result === null || result === (places[name] === 'nowhere' ? 'failed' : name),
  );

/** While the page looks for a file, nobody asks for it again. */
export const asksOnce = () =>
  names.every(name => {
    const url = getAddress(name);
    const asks = [
      ...channels.worker.filter(({source}) => source === 'devtools-page'),
      ...channels.tab.map(({message}) => message),
    ].filter(({payload}) => payload.url === url);
    return asks.length + browser.fetches.filter(request => request.url === url).length <= 1;
  });

/** @eventuallyAlways */
export const ends = () => requests.every(({result}) => result !== null);
