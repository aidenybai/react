// The external runtime of experimental builds, which reads the instructions of the server from
// `<template>` elements: data comes or fails in any order, and observers and timers run late.
// @mutant react-dom-bindings/src/server/ReactDOMServerExternalRuntime.js :: handleMutations(fizzInstrObserver.takeRecords()); => fizzInstrObserver.takeRecords();
import {world} from '../../src/World.ts';
import {
  browser,
  finish,
  hasRecords,
  names,
  observe,
  receive,
  render,
  waits,
} from './runtimePage.ts';
import {show} from './Browser.ts';
import '../../.source/fizz-experimental/packages/react-dom-bindings/src/server/ReactDOMServerExternalRuntime.js';

type Part = 'x' | 'y' | 'inner';
const parts: ReadonlyArray<Part> = ['x', 'y', 'inner'];
const results: Partial<Record<Part, 'ready' | 'failed'>> = {};
let isLoaded = false;

export const settle = (part: Part, result: 'ready' | 'failed') => {
  // ../../repros/bugs/fizz-error-after-queued-segment.ts
  if (results[part] !== undefined || (part === 'inner' && result === 'failed')) return;
  results[part] = result;
  if (result === 'ready') waits[part].resolve();
  else waits[part].reject(new Error(part));
};

/** The server works and writes, and the page gets it. */
export const run = () => {
  world.settle();
  receive();
};
export const callObserver = () => {
  observe();
};
export const tick = () => {
  browser.runTimers();
};
export const load = () => {
  if (isLoaded || render.ended === 'open' || browser.unclosed) return;
  isLoaded = true;
  finish();
};

export const nothingGoesWrong = () => browser.problems.length === 0 && render.problems.length === 0;

/** The document has no scripts but the runtime itself. */
export const sendsNoScripts = () => !/<script(?! src="runtime.js")/.test(render.output);

const text = (): string => show(browser.document).replace(/<div hidden[^]*?<\/div>/g, '');

/** A part is there once: its content, or its fallback. */
export const showsEachPartOnce = () =>
  names.every(name => {
    const isShown = text().includes(`<p>${name}`);
    return (
      isShown !== text().includes(`<i>no ${name}</i>`) && (!isShown || results[name] === 'ready')
    );
  });

/** Once the document is loaded and the timers ran, each part has what the server sent for it. */
export const endsRight = () => {
  if (!isLoaded || browser.isWaiting || hasRecords()) return true;
  const isLeft = browser.document.elements.some(node => node.dataset.bid !== undefined);
  return (
    !isLeft &&
    parts.every(
      part => results[part] !== undefined || (part === 'inner' && results.x === 'failed'),
    ) &&
    names.every(name => text().includes(`<p>${name}`) === (results[name] === 'ready')) &&
    text().includes('<b>inner</b>') === (results.x === 'ready')
  );
};
