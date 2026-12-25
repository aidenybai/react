// @mutant react-devtools-extensions/src/main/evalInInspectedWindow.js :: clearTimeout(timeout); => void 0;
// @mutant react-devtools-extensions/src/main/reactPolling.js :: if (attempt === attemptsThreshold) { => if (attempt >= attemptsThreshold) {
// @mutant react-devtools-extensions/src/main/reactPolling.js :: status = 'aborted'; => void 0;
// @mutant react-devtools-extensions/src/contentScripts/fallbackEvalContext.js :: response.result = evalScripts[scriptId].fn.apply(null, args); => void 0;
import {world} from '../../src/World.ts';
import {terminal} from '../../src/devtools-globals.ts';
import {browser, type Channel, channels} from '../../src/devtools-chrome.ts';
import {deliver} from '../../src/devtools-extension.ts';
import {startReactPolling} from '../../.source/devtools/packages/react-devtools-extensions/src/main/reactPolling.js';

/** What Chrome was asked to run in the page, oldest first. */
let questions: ReadonlyArray<(result: unknown, exception?: unknown) => void> = [];
/** How often DevTools asked the page. The numbers of the questions and timers grow, so it is bounded. */
let asked = 0;
const limit = 3;
browser.evaluate = (_code, receive) => {
  asked++;
  questions = [...questions, receive];
};
terminal.isRecording = true;

let hasReact = false;
let isAborted = false;
let wasFoundLate = false;
const heard = {found: 0, slow: 0};
const THRESHOLD = 2;
const {abort} = (startReactPolling as any)(
  () => {
    heard.found++;
    wasFoundLate ||= isAborted;
  },
  THRESHOLD,
  () => {
    heard.slow++;
  },
);
/** tla-ts leaves out an async step that writes only what other modules own: see repros/gaps/devtools-async-step.tla.ts. */
let isRunning = false;
const settle = async () => {
  isRunning = true;
  for (let job = 0; job < 8; job++) await null;
  isRunning = false;
};

/** React registers with the hook of the page. */
export const loadReact = () => {
  hasReact = true;
  (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = {renderers: {size: 1}};
};
/** The page can forbid scripts from strings. Then the content script answers, also with an error. */
export const evaluate = async (page: 'open' | 'strict' | 'broken') => {
  const [receive, ...rest] = questions;
  if (receive === undefined) return;
  questions = rest;
  mustFind = hasReact && page !== 'broken' && !isAborted;
  if (page === 'open') receive(hasReact);
  else {
    if (page === 'broken') (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__ = {};
    receive(undefined, {isException: true, value: 'unsafe-eval'});
  }
  await settle();
};
export const pass = async (channel: Channel) => {
  if (await deliver(channel)) await settle();
};
/** Half a second between two questions, or ten that are too long for an answer. */
export const wait = async () => {
  if (world.timers.length === 0 || (questions.length === 0 && asked === limit)) return;
  mustFind = false;
  world.runTimer();
  await settle();
};
/** The user goes to another page. */
export const leave = () => {
  if (isAborted) return;
  isAborted = true;
  mustFind = false;
  abort();
};

/** DevTools hears about React once, and not on another page. */
export const findsOnce = () => heard.found <= 1 && !wasFoundLate && (heard.found === 0 || hasReact);

/** Whether the page was asked while React was there, and the time for the answer isn't over. */
let mustFind = false;
export const findsReact = () =>
  !mustFind || heard.found > 0 || Object.values(channels).some(messages => messages.length > 0);

/** It tells once that it takes long. */
export const tellsOnce = () => heard.slow <= 1 && (asked <= THRESHOLD || heard.slow === 1);

/** Until React is there, something goes on, or the console has the reason why not. */
export const keepsAsking = () =>
  heard.found > 0 ||
  isAborted ||
  questions.length > 0 ||
  Object.values(channels).some(messages => messages.length > 0) ||
  world.timers.length > 0 ||
  terminal.lines.some(({method}) => method === 'error');

/** With an answer there is no timer that says that none came. */
export const stopsTimers = () =>
  world.timers.length <= 1 && (heard.found === 0 || world.timers.length === 0);
