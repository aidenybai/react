/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The scripts of the extension for one tab: its panel, its service worker and its content scripts. */
import {type Channel, channels, receiveInWindow, runtimeMessages, TAB} from './devtools-chrome.ts';
// The panel.
import fetchFileWithCaching from '../.source/devtools/packages/react-devtools-extensions/src/main/fetchFileWithCaching.js';
import {evalInInspectedWindow} from '../.source/devtools/packages/react-devtools-extensions/src/main/evalInInspectedWindow.js';
// The content scripts.
import '../.source/devtools/packages/react-devtools-extensions/src/contentScripts/fileFetcher.js';
import '../.source/devtools/packages/react-devtools-extensions/src/contentScripts/proxy.js';
import '../.source/devtools/packages/react-devtools-extensions/src/contentScripts/fallbackEvalContext.js';
// The service worker.
import '../.source/devtools/packages/react-devtools-extensions/src/background/index.js';

export {fetchFileWithCaching, evalInInspectedWindow};

/** Each script has its own `chrome.runtime.onMessage`. What listens from here on is in the panel. */
const [receiveFiles, receiveResults, fetchInPage, evaluateInPage, receiveInWorker] =
  runtimeMessages.listeners.splice(0);
runtimeMessages.listeners.push(receiveFiles, receiveResults);

const receivers: Record<Channel, (message: any) => void> = {
  worker: message => receiveInWorker(message, {tab: {id: TAB}}),
  panel: message => runtimeMessages.listeners.slice().forEach(listener => listener(message)),
  tab: ({message, respond}) => {
    for (const listener of [fetchInPage, evaluateInPage]) listener(message, {}, respond);
  },
  window: receiveInWindow,
};

/** Passes on the oldest message of a channel. Returns whether there was one. */
export const deliver = async (channel: Channel): Promise<boolean> => {
  if (channels[channel].length === 0) return false;
  receivers[channel](channels[channel].shift());
  for (let job = 0; job < 4; job++) await null;
  return true;
};
