/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * The runtimes of Parcel, of Turbopack and of native modules, with the modules and
 * the chunks of `host/webpack.js`. Import it before the source of React.
 */
import {webpack} from './webpack.js';

const load = file => {
  webpack.requested.push(file);
  return new Promise((resolve, reject) => {
    webpack.loading.push(resolve);
    webpack.failing.push(reject);
  });
};
const getModule = id => webpack.modules[id];

/** The import maps that the client passed to Parcel. */
export const importMaps = [];

Object.assign(globalThis, {
  parcelRequire: Object.assign(id => webpack.modules[id], {
    load,
    extendImportMap: map => void importMaps.push(map),
    meta: {publicUrl: '/static/', devServer: null},
  }),
  __turbopack_require__: getModule,
  __turbopack_load_by_url__: load,
  /** `import()`. The id of a module is the name of its file. */
  importModule: file =>
    load(file).then(() => getModule(file.slice(file.lastIndexOf('/') + 1).replace('.js', ''))),
});
