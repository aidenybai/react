// @mutant react-server-dom-webpack/src/server/ReactFlightServerConfigWebpackBundler.js :: name = modulePath.slice(idx + 1); => name = modulePath.slice(idx);
import '../../host/web.js';
import * as ESMClient from '../../.source/flight-esm/packages/react-server-dom-esm/src/client/ReactFlightClientConfigBundlerESM.js';
import * as ESM from '../../.source/flight-esm/packages/react-server-dom-esm/src/ReactFlightESMReferences.js';
import * as ESMServer from '../../.source/flight-esm/packages/react-server-dom-esm/src/server/ReactFlightServerConfigESMBundler.js';
import * as ParcelClient from '../../.source/flight-bundlers/packages/react-server-dom-parcel/src/client/ReactFlightClientConfigBundlerParcel.js';
import * as Parcel from '../../.source/flight-bundlers/packages/react-server-dom-parcel/src/ReactFlightParcelReferences.js';
import * as ParcelServer from '../../.source/flight-bundlers/packages/react-server-dom-parcel/src/server/ReactFlightServerConfigParcelBundler.js';
import * as TurbopackClient from '../../.source/flight-bundlers/packages/react-server-dom-turbopack/src/client/ReactFlightClientConfigBundlerTurbopack.js';
import * as Turbopack from '../../.source/flight-bundlers/packages/react-server-dom-turbopack/src/ReactFlightTurbopackReferences.js';
import * as TurbopackServer from '../../.source/flight-bundlers/packages/react-server-dom-turbopack/src/server/ReactFlightServerConfigTurbopackBundler.js';
import * as WebpackClient from '../../.source/flight-client/packages/react-server-dom-webpack/src/client/ReactFlightClientConfigBundlerWebpack.js';
import * as Webpack from '../../.source/flight-server/packages/react-server-dom-webpack/src/ReactFlightWebpackReferences.js';
import * as WebpackServer from '../../.source/flight-server/packages/react-server-dom-webpack/src/server/ReactFlightServerConfigWebpackBundler.js';

/**
 * A reference to an export of a client module, from the server through the
 * manifests of the bundler to the client. The client gets that very export:
 * by its name, by the alias of the bundler, as the whole module, as the default
 * of an interop module, and for a module that is async. A name that only the
 * prototype of the module has gives nothing.
 */
type Name = 'Button' | 'Aliased' | '*' | '' | 'toString';
type Bundler = 'webpack' | 'turbopack' | 'parcel' | 'esm';

const exported = {
  Button: {is: 'Button'},
  a: {is: 'Aliased'},
  default: {is: 'default'},
  __esModule: true,
};
const loaded: any = {status: 'fulfilled', value: exported, then: () => {}};
const require = (id: string) => (id === 'async' ? loaded : exported);
Object.assign(globalThis, {
  __webpack_require__: require,
  __turbopack_require__: require,
  parcelRequire: require,
});

const viaManifest = (References: any, Server: any, Client: any, name: Name, isAsync: boolean) => {
  const reference = References.registerClientReference(() => {}, 'button.js', name);
  const chunks = ['1', '1.js'];
  const server = {'button.js': {id: 'client', chunks, name: '*', async: isAsync}};
  // The client of a server renderer has modules of its own.
  const id = isAsync ? 'async' : 'module';
  const consumer = {
    client: {'*': {id, chunks: [], name: '*'}, Aliased: {id, chunks: [], name: 'a'}},
  };
  const metadata = Server.resolveClientReferenceMetadata(server, reference);
  const wire = JSON.parse(JSON.stringify(metadata));
  return Client.requireModule(Client.resolveClientReference(consumer, wire));
};

const load = (bundler: Bundler, name: Name, isAsync: boolean): unknown => {
  if (bundler === 'webpack')
    return viaManifest(Webpack, WebpackServer, WebpackClient, name, isAsync);
  if (bundler === 'turbopack')
    return viaManifest(Turbopack, TurbopackServer, TurbopackClient, name, isAsync);
  if (bundler === 'parcel') {
    const reference = (Parcel.createClientReference as any)(
      'module',
      name === 'Aliased' ? 'a' : name,
      [],
    );
    const metadata = (ParcelServer.resolveClientReferenceMetadata as any)(null, reference);
    return (ParcelClient as any).requireModule(
      (ParcelClient as any).resolveClientReference(null, JSON.parse(JSON.stringify(metadata))),
    );
  }
  const reference = (ESM.registerClientReference as any)(() => {}, 'file:///app/button.js', name);
  const metadata = (ESMServer.resolveClientReferenceMetadata as any)('file:///app/', reference);
  // Its `import` isn't run here: only the place that it imports from.
  return (ESMClient as any).resolveClientReference('/static/', metadata);
};

let last: null | {bundler: Bundler; name: Name; isAsync: boolean; value: any} = null;
export const read = (bundler: Bundler, name: Name, isAsync: boolean) => {
  // Parcel and ESM modules have neither, and no names for a whole module.
  if ((bundler === 'parcel' || bundler === 'esm') && (isAsync || name === '*' || name === ''))
    return;
  last = {bundler, name, isAsync, value: load(bundler, name, isAsync)};
};

export const givesTheExport = () => {
  if (last === null) return true;
  const {bundler, name, value} = last;
  if (bundler === 'esm') return value.specifier === '/static/button.js' && value.name === name;
  if (name === '*') return value === exported;
  if (name === '') return value === exported.default;
  if (name === 'toString') return value === undefined;
  return value?.is === name;
};

/** A module outside the folder that the server hosts isn't given to the client. */
const staysInside = (() => {
  const reference = (ESM.registerClientReference as any)(() => {}, 'file:///other/secret.js', 'x');
  try {
    (ESMServer.resolveClientReferenceMetadata as any)('file:///app/', reference);
    return false;
  } catch {
    return true;
  }
})();
export const onlyHostedModules = () => staysInside;
