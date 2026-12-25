// @mutant react-server-dom-turbopack/src/client/ReactFlightClientConfigTargetTurbopackServer.js :: (typeof chunk === 'string' ? chunk : chunk[0]) => chunk
// @mutant react-server-dom-webpack/src/client/ReactFlightClientConfigTargetWebpackServer.js :: for (let i = 1; i < chunks.length; i += 2) { => for (let i = 1; i < chunks.length; i++) {
import {check} from '../../src/World.ts';
import '../../host/web.js';
import BundlersDOM from '../../.source/flight-bundlers/packages/react-dom/src/ReactDOMSharedInternals.js';
import * as ParcelBrowser from '../../.source/flight-bundlers/packages/react-server-dom-parcel/src/client/ReactFlightClientConfigTargetParcelBrowser.js';
import * as Parcel from '../../.source/flight-bundlers/packages/react-server-dom-parcel/src/client/ReactFlightClientConfigTargetParcelServer.js';
import * as TurbopackBrowser from '../../.source/flight-bundlers/packages/react-server-dom-turbopack/src/client/ReactFlightClientConfigTargetTurbopackBrowser.js';
import * as Turbopack from '../../.source/flight-bundlers/packages/react-server-dom-turbopack/src/client/ReactFlightClientConfigTargetTurbopackServer.js';
import * as Unbundled from '../../.source/flight-bundlers/packages/react-server-dom-unbundled/src/client/ReactFlightClientConfigTargetNodeServer.js';
import WebpackDOM from '../../.source/flight-client/packages/react-dom/src/ReactDOMSharedInternals.js';
import * as Webpack from '../../.source/flight-client/packages/react-server-dom-webpack/src/client/ReactFlightClientConfigTargetWebpackServer.js';
import ESMDOM from '../../.source/flight-esm/packages/react-dom/src/ReactDOMSharedInternals.js';
import * as ESMBrowser from '../../.source/flight-esm/packages/react-server-dom-esm/src/client/ReactFlightClientConfigTargetESMBrowser.js';
import * as ESM from '../../.source/flight-esm/packages/react-server-dom-esm/src/client/ReactFlightClientConfigTargetESMServer.js';

/**
 * A server that renders HTML gives the browser the script of each chunk of a
 * module, once, with the prefix, the nonce and the `crossorigin` of the app.
 * Without a prefix it can't. A client in a browser does nothing here.
 */
type Bundler = 'webpack' | 'unbundled' | 'turbopack' | 'parcel' | 'esm';
type CrossOrigin = 'none' | '' | 'use-credentials';

Object.assign(globalThis, {parcelRequire: {meta: {publicUrl: '/static/'}}});
let calls: Array<{isModule: boolean; href: string; crossOrigin: unknown; nonce: unknown}> = [];
const record =
  (isModule: boolean) =>
  (href: string, {crossOrigin, nonce}: any) =>
    void calls.push({isModule, href, crossOrigin, nonce});
for (const internals of [BundlersDOM, WebpackDOM, ESMDOM] as Array<any>)
  internals.d = {...internals.d, X: record(false), M: record(true)};

/** Each bundler has a way of its own to write the chunks of a module. */
const chunks = {
  webpack: (names: Array<string>) => names.flatMap((name, index) => [`${index}`, name]),
  unbundled: (names: Array<string>) => names.flatMap((name, index) => [`${index}`, name]),
  // The first one stands for a chunk that was merged with others.
  turbopack: (names: Array<string>) =>
    names.map((name, index) => (index === 0 ? [name, 'other.js'] : name)),
  parcel: (names: Array<string>) => names,
};
const all: any = {
  webpack: Webpack.prepareDestinationWithChunks,
  unbundled: Unbundled.prepareDestinationWithChunks,
  turbopack: Turbopack.prepareDestinationWithChunks,
  parcel: Parcel.prepareDestinationWithChunks,
};

export const preinits = (
  bundler: Bundler,
  count: 0 | 1 | 2,
  crossOrigin: CrossOrigin,
  hasNonce: boolean,
  hasPrefix: boolean,
) => {
  calls = [];
  const nonce = hasNonce ? 'nonce' : undefined;
  const loading = !hasPrefix
    ? null
    : crossOrigin === 'none'
    ? {prefix: '/static/'}
    : {prefix: '/static/', crossOrigin};
  // A module of ESM is a script itself, and has no chunks.
  const names = bundler === 'esm' ? ['a.js'] : ['a.js', 'b.js'].slice(0, count);
  if (bundler === 'esm') (ESM.prepareDestinationForModuleImpl as any)(loading, names[0], nonce);
  else all[bundler](loading, chunks[bundler](names), nonce);

  // Parcel knows its URL, and has no option for `crossorigin`.
  const isParcel = bundler === 'parcel';
  const expected = hasPrefix || isParcel ? names : [];
  check(
    calls.length === expected.length &&
      expected.every((name, index) => {
        const call = calls[index];
        return (
          call.href === `/static/${name}` &&
          call.nonce === nonce &&
          call.isModule === (isParcel || bundler === 'esm') &&
          call.crossOrigin === (isParcel || crossOrigin === 'none' ? undefined : crossOrigin)
        );
      }),
    `${bundler} gave ${JSON.stringify(calls)}`,
  );
};

export const browsersDoNothing = () => {
  calls = [];
  const loading: any = {prefix: '/static/'};
  (TurbopackBrowser.prepareDestinationWithChunks as any)(loading, ['a.js'], 'nonce');
  (ParcelBrowser.prepareDestinationWithChunks as any)(loading, ['a.js'], 'nonce');
  (ESMBrowser.prepareDestinationForModuleImpl as any)(loading, 'a.js', 'nonce');
  check(calls.length === 0, 'a browser preinitialized a script');
};
