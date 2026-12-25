/**
 * `createPortal` of the Fabric renderer gives the tag of a surface to the reconciler, but since
 * react/react#32260 the host config expects an object with a `containerTag`. So the native side is
 * asked to complete the surface `undefined`, and the content never gets to its surface.
 *
 * Undecided, since React Native doesn't export `createPortal`, and no test of React has a portal in
 * Fabric. This runs the source of React, which `node src/source.ts commit-fabric` prepares, on the
 * native side of `host/FabricNative.js`.
 */
import {world} from '../../src/World.ts';
import * as Native from '../../.source/commit-fabric/formal/host/FabricNative.js';
import * as React from '../../.source/commit-fabric/packages/react/src/ReactClient.js';
import * as Fabric from '../../.source/commit-fabric/packages/react-native-renderer/src/ReactFabric.js';

const roots: Map<unknown, ReadonlyArray<{viewName: string}>> = (Native as any).native.roots;
const [surface, other] = [11, 21];
const portal = Fabric.createPortal(React.createElement('b') as any, other);
Fabric.flushSync(
  () => void Fabric.render(React.createElement('p', null, portal as any), surface, null, true),
);
world.settle();
const surfaces = [...roots].map(
  ([tag, views]) => `${tag} has ${views.map(({viewName}) => viewName).join()}`,
);
console.log(`The portal is for the surface ${other}. ${surfaces.join(', ')}`);
process.exit(roots.get(other)?.[0]?.viewName === 'b' && !roots.has(undefined) ? 0 : 1);
