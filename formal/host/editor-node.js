/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * What `react-devtools-core/src/editor.js` uses of Node and of `shell-quote`, which starts programs:
 * `fs`, `path`, `child_process`, `process` and `parse`. `machine` is the computer of the user.
 */
export const machine = {files: [], processes: '', started: []};

export const existsSync = file => machine.files.includes(file);
export const isAbsolute = file => file.startsWith('/');
export const join = (folder, file) => `${folder}/${file}`;
export const basename = file => file.slice(file.lastIndexOf('/') + 1);

export const execSync = () => machine.processes;
export const spawn = (command, args) => {
  const child = {
    command,
    args,
    isRunning: true,
    listeners: {},
    on: (event, listener) => {
      child.listeners[event] = listener;
    },
    kill: () => {
      child.isRunning = false;
    },
  };
  machine.started.push(child);
  return child;
};

/** `shell-quote` knows quotes too, which the checks don't use. */
export const parse = text => text.split(' ');

export default {env: {}, platform: 'darwin'};
