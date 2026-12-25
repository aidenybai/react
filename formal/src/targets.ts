/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/**
 * A target is one build of React's source: `src/source.ts` writes the modules
 * to `.source/<target>`, with the same forks that `scripts/rollup/forks.js`
 * picks for a bundle.
 */
export interface Target {
  /** Folders of the repository whose modules the target has. */
  readonly packages: ReadonlyArray<string>;
  /**
   * The name in `scripts/shared/inlinedHostConfigs.js`, such as `dom-node`. It
   * picks the forks of the host configs, by the longest matching prefix.
   */
  readonly renderer?: string;
  /** The `react-server` condition: `react` is its server entry. */
  readonly isReactServer?: boolean;
  /** `__DEV__`. The default is false. */
  readonly isDev?: boolean;
  /** `__EXPERIMENTAL__`. The default is false, as in the canary that the repros run. */
  readonly isExperimental?: boolean;
  /** Names that a module of the target exports as well, by the path of the module. */
  readonly expose?: Readonly<Record<string, ReadonlyArray<string>>>;
  /** `__PROFILE__`. The default is the value of `isDev`. */
  readonly isProfile?: boolean;
  /**
   * Replaces a module, by its path in the repository or the name of its package, with another file of
   * the repository.
   */
  readonly replace?: Readonly<Record<string, string>>;
  /**
   * CommonJS packages of `node_modules` that the target has a copy of, with the files that the copy
   * requires in place of modules that tla-ts can't load.
   */
  readonly copies?: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

/**
 * Files in place of modules of Node or npm that tla-ts can't load. Each is a
 * boundary of the checks: say in the notes of a module what it leaves out.
 */
export const modules: Readonly<Record<string, string>> = {
  'clipboard-js': 'formal/host/clipboard.js',
  'react-devtools-feature-flags':
    'packages/react-devtools-shared/src/config/DevToolsFeatureFlags.default.js',
  crypto: 'formal/host/crypto.js',
  '@babel/core': 'formal/host/babel-core.js',
  'pretty-format': 'formal/host/pretty-format.js',
  '@babel/code-frame': 'formal/host/babel-code-frame.js',
  'node:crypto': 'formal/host/crypto.js',
  async_hooks: 'formal/host/async_hooks.js',
  util: 'formal/host/util.js',
  stream: 'formal/host/stream.js',
  'react-native/react-private-interface': 'formal/host/FabricNative.js',
  'react-native/setup-env': 'formal/host/FabricSetup.js',
  'art/core/transform': 'formal/host/ArtTransform.js',
  'art/modes/current': 'formal/host/ArtMode.js',
  'art/modes/fast-noSideEffects': 'formal/host/ArtMode.js',
  // Rollup inlines it in the open source experimental builds.
  ReactFeatureFlagsDynamic: 'packages/shared/forks/ReactFeatureFlagsDynamic.default.js',
};

const core = [
  'packages/react',
  'packages/scheduler',
  'packages/shared',
  'packages/react-reconciler',
];

const treeHost = {
  'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/ReactFiberConfigTree.js',
  'packages/shared/ReactComponentStackFrame.js': 'formal/host/ComponentStackFrameTree.js',
};

/** An entry of a bundler's package for React Server Components, on one host. */
const flightEntry = (
  bundler: 'webpack' | 'turbopack' | 'parcel' | 'esm' | 'unbundled',
  host: 'node' | 'edge' | 'browser',
  side: 'server' | 'client',
  options: Partial<Target> = {},
): Target => ({
  packages: [`packages/react-server-dom-${bundler}`],
  renderer: `dom-${host}-${bundler}`,
  isReactServer: side === 'server',
  ...options,
  replace: {
    'packages/react-server/src/ReactFlightServerConfigDebugNode.js':
      'packages/react-server/src/ReactFlightServerConfigDebugNoop.js',
    // The same module, except that `import()` is a function that the model has.
    ...(bundler === 'esm' && {
      'packages/react-server-dom-esm/src/client/ReactFlightClientConfigBundlerESM.js':
        'formal/host/ReactFlightClientConfigBundlerESM.js',
    }),
    ...(bundler === 'unbundled' && {
      'packages/react-server-dom-unbundled/src/client/ReactFlightClientConfigBundlerNode.js':
        'formal/host/ReactFlightClientConfigBundlerNode.js',
    }),
    ...options.replace,
  },
});

/** Fizz has a stand-in for `Readable` of its own, whose reader takes the chunks one by one. */
const fizzStream = {'formal/host/stream.js': 'formal/host/fizzStream.js'};

export const targets: Readonly<Record<string, Target>> = {
  /** The reconciler with the host of `host/ReactFiberConfig.js`, whose instances are plain objects. */
  client: {
    packages: [...core, 'packages/react-is', 'packages/use-sync-external-store'],
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/ReactFiberConfig.js',
    },
  },
  /** The reconciler with the host of `host/ReactFiberConfigTree.js`, which has timers and namespaces. */
  tree: {packages: core, replace: treeHost},
  /** The same with the experimental flags, such as `optimisticKey` and async iterables. */
  'tree-experimental': {packages: core, replace: treeHost, isExperimental: true},
  /** The same with `__DEV__`, for Fast Refresh and what only development does. */
  'tree-dev': {packages: core, replace: treeHost, isDev: true},
  /** `client` with microtasks, event priorities and images, like a browser: `src/reconciler.ts`. */
  'client-browser': {
    packages: core,
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/ReactFiberConfigBrowser.js',
      'packages/shared/ReactComponentStackFrame.js': 'formal/host/ComponentStackFrameBrowser.js',
    },
  },
  /** `client-browser` with `act` and the warnings. */
  'client-browser-dev': {
    packages: core,
    isDev: true,
    isProfile: false,
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/ReactFiberConfigBrowser.js',
      'packages/shared/ReactComponentStackFrame.js': 'formal/host/ComponentStackFrameBrowser.js',
      'packages/shared/enqueueTask.js': 'formal/host/EnqueueTaskBrowser.js',
    },
  },
  /** `client-browser` with the experimental features, such as gestures and `cache` on the client. */
  'client-browser-experimental': {
    packages: core,
    isExperimental: true,
    replace: {
      // Its fork for experimental builds imports a module that only a bundler finds. Apart from
      // that, the flags are the same.
      'packages/shared/ReactFeatureFlags.js': 'packages/shared/ReactFeatureFlags.js',
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/ReactFiberConfigBrowser.js',
      'packages/shared/ReactComponentStackFrame.js': 'formal/host/ComponentStackFrameBrowser.js',
    },
  },
  /** React DOM in a browser. */
  dom: {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-client',
    ],
    renderer: 'dom-browser',
  },
  /** React DOM in a browser, as in development. */
  'dom-dev': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-client',
    ],
    renderer: 'dom-browser',
    isDev: true,
    // A build without the Profiler, whose times would make every state new.
    isProfile: false,
  },
  /** The reconciler with the host of `host/CommitHost.js`, which has hydration, view transitions and more. */
  commit: {
    packages: core,
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/CommitHost.js',
      'packages/shared/ReactComponentStackFrame.js': 'formal/host/ComponentStackFrameCommit.js',
    },
  },
  /** `commit` with the flags of the experimental builds, such as gestures and `parentEnter`. */
  'commit-experimental': {
    packages: core,
    isExperimental: true,
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/CommitHost.js',
      'packages/shared/ReactComponentStackFrame.js': 'formal/host/ComponentStackFrameCommit.js',
    },
  },
  /** `commit` of a development build, with Strict Mode and the warnings. */
  'commit-dev': {
    packages: core,
    isDev: true,
    isProfile: false,
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/CommitHost.js',
      'packages/shared/ReactComponentStackFrame.js': 'formal/host/ComponentStackFrameCommit.js',
    },
  },
  /** `commit` of a profiling build, which measures renders and effects. */
  'commit-profile': {
    packages: core,
    isProfile: true,
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/CommitHost.js',
      'packages/shared/ReactComponentStackFrame.js': 'formal/host/ComponentStackFrameCommit.js',
    },
  },
  /** `react-test-renderer`. */
  'commit-test': {
    packages: [...core, 'packages/react-test-renderer', 'packages/react-suspense-test-utils'],
    renderer: 'test',
    replace: {
      'packages/shared/ReactFeatureFlags.js':
        'packages/shared/forks/ReactFeatureFlags.test-renderer.js',
    },
  },
  /** `react-art`, on the nodes of `host/ArtMode.js`. */
  'commit-art': {packages: [...core, 'packages/react-art'], renderer: 'art'},
  /** The Fabric renderer of React Native, on the native side of `host/FabricNative.js`. */
  'commit-fabric': {
    packages: [...core, 'packages/react-native-renderer'],
    renderer: 'fabric',
    replace: {
      'packages/shared/ReactComponentStackFrame.js': 'formal/host/ComponentStackFrameCommit.js',
      'packages/shared/ReactFeatureFlags.js':
        'packages/shared/forks/ReactFeatureFlags.native-oss.js',
    },
  },
  /** `react-noop-renderer` with a host that React mutates. */
  'commit-noop': {
    packages: [...core, 'packages/react-noop-renderer'],
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/NoopMutation.js',
      'packages/react-reconciler/index.js': 'formal/host/NoopMutation.js',
      'packages/scheduler/index.js': 'packages/scheduler/unstable_mock.js',
    },
  },
  /** `commit-noop` with the flags of the experimental builds, for gestures. */
  'commit-noop-experimental': {
    packages: [...core, 'packages/react-noop-renderer'],
    isExperimental: true,
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/NoopMutation.js',
      'packages/react-reconciler/index.js': 'formal/host/NoopMutation.js',
      'packages/scheduler/index.js': 'packages/scheduler/unstable_mock.js',
    },
  },
  /** `react-noop-renderer` with a host that React clones. */
  'commit-noop-persistent': {
    packages: [...core, 'packages/react-noop-renderer'],
    replace: {
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/NoopPersistence.js',
      'packages/react-reconciler/index.js': 'formal/host/NoopPersistence.js',
      'packages/scheduler/index.js': 'packages/scheduler/unstable_mock.js',
    },
  },
  /** Fizz, the streaming renderer to HTML, on Node. */
  fizz: {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-server',
    ],
    renderer: 'dom-node',
    replace: fizzStream,
  },
  /** `renderToString` and `renderToStaticMarkup`. */
  'fizz-legacy': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-server',
    ],
    renderer: 'dom-legacy',
  },
  /** Fizz on web streams. */
  'fizz-edge': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-server',
    ],
    renderer: 'dom-edge',
  },
  /** Fizz on the direct streams of Bun. */
  'fizz-bun': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-server',
    ],
    renderer: 'dom-bun',
    replace: fizzStream,
  },
  /** Fizz of the experimental builds, which can send data for an external runtime in place of scripts. */
  'fizz-experimental': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-server',
    ],
    renderer: 'dom-edge',
    isExperimental: true,
    replace: {
      ...fizzStream,
      'packages/react-server/src/ReactServerStreamConfig.js':
        'formal/host/ReactServerStreamConfig.js',
    },
  },
  /** Fizz with the stream config of `host/ReactServerStreamConfig.js`, whose chunks are strings. */
  'fizz-text': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-server',
    ],
    renderer: 'dom-edge',
    replace: {
      'packages/react-server/src/ReactServerStreamConfig.js':
        'formal/host/ReactServerStreamConfig.js',
    },
  },
  /** `react-markup` on a server. */
  markup: {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-client',
      'packages/react-server',
      'packages/react-markup',
    ],
    renderer: 'markup',
    isReactServer: true,
    isExperimental: true,
  },
  /** `react-markup` on a client. */
  'markup-client': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-server',
      'packages/react-markup',
    ],
    renderer: 'markup',
    isExperimental: true,
  },
  /** The server of React Server Components, for webpack on Node. */
  'flight-server': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-server',
      'packages/react-server-dom-webpack',
    ],
    renderer: 'dom-node-webpack',
    isReactServer: true,
    replace: {
      // Only for the async stacks of the debugger. tla-ts has no `createHook`.
      'packages/react-server/src/ReactFlightServerConfigDebugNode.js':
        'packages/react-server/src/ReactFlightServerConfigDebugNoop.js',
      'packages/react-server/src/ReactServerStreamConfig.js': 'formal/host/FlightStreamConfig.js',
    },
  },
  /** The same server with the experimental flags, such as `taint`. */
  'flight-server-experimental': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-server',
      'packages/react-server-dom-webpack',
    ],
    renderer: 'dom-node-webpack',
    isReactServer: true,
    isExperimental: true,
    replace: {
      'packages/react-server/src/ReactFlightServerConfigDebugNode.js':
        'packages/react-server/src/ReactFlightServerConfigDebugNoop.js',
      'packages/react-server/src/ReactServerStreamConfig.js': 'formal/host/FlightStreamConfig.js',
    },
  },
  /** The client of React Server Components, for webpack on Node. */
  'flight-client': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-client',
      'packages/react-server',
      'packages/react-server-dom-webpack',
    ],
    renderer: 'dom-node-webpack',
    replace: {
      // The same functions on the global `TextDecoder`, which `host/web.js` has.
      'packages/react-client/src/ReactFlightClientStreamConfigNode.js':
        'packages/react-client/src/ReactFlightClientStreamConfigWeb.js',
    },
  },
  /** The client with the experimental flags, for tee and ledgers, and the decoder of Node. */
  'flight-client-experimental': {
    packages: [
      ...core,
      'packages/react-dom',
      'packages/react-dom-bindings',
      'packages/react-client',
      'packages/react-server',
      'packages/react-server-dom-webpack',
    ],
    renderer: 'dom-node-webpack',
    isExperimental: true,
  },
  /** The server entries of webpack for Node, with the real writer of bytes. */
  'flight-server-node': {
    packages: ['packages/react-server-dom-webpack'],
    renderer: 'dom-node-webpack',
    isReactServer: true,
    replace: {
      'packages/react-server/src/ReactFlightServerConfigDebugNode.js':
        'packages/react-server/src/ReactFlightServerConfigDebugNoop.js',
    },
  },
  /** The server entries of webpack for edge runtimes. */
  'flight-server-edge': {
    packages: ['packages/react-server-dom-webpack'],
    renderer: 'dom-edge-webpack',
    isReactServer: true,
    replace: {
      'packages/react-server/src/ReactFlightServerConfigDebugNode.js':
        'packages/react-server/src/ReactFlightServerConfigDebugNoop.js',
    },
  },
  /** The server entries of webpack for browsers. */
  'flight-server-browser': {
    packages: ['packages/react-server-dom-webpack'],
    renderer: 'dom-browser-webpack',
    isReactServer: true,
  },
  /** The client entries of webpack for edge runtimes. */
  'flight-client-edge': {
    packages: ['packages/react-server-dom-webpack'],
    renderer: 'dom-edge-webpack',
  },
  /** The client entries of webpack for browsers. */
  'flight-client-browser': {
    packages: ['packages/react-server-dom-webpack'],
    renderer: 'dom-browser-webpack',
  },
  'flight-parcel-server-node': flightEntry('parcel', 'node', 'server'),
  'flight-parcel-server-edge': flightEntry('parcel', 'edge', 'server'),
  'flight-parcel-server-browser': flightEntry('parcel', 'browser', 'server'),
  'flight-parcel-client-node': flightEntry('parcel', 'node', 'client'),
  'flight-parcel-client-edge': flightEntry('parcel', 'edge', 'client'),
  'flight-parcel-client-browser': flightEntry('parcel', 'browser', 'client'),
  'flight-esm-server-node': flightEntry('esm', 'node', 'server'),
  'flight-esm-client-node': flightEntry('esm', 'node', 'client'),
  'flight-esm-client-browser': flightEntry('esm', 'browser', 'client'),
  'flight-unbundled-server-node': flightEntry('unbundled', 'node', 'server'),
  'flight-unbundled-client-node': flightEntry('unbundled', 'node', 'client'),
  /** With the experimental flags, for the tee and the object references that only Turbopack has. */
  'flight-turbopack-server-node': flightEntry('turbopack', 'node', 'server', {
    isExperimental: true,
  }),
  'flight-turbopack-client-node': flightEntry('turbopack', 'node', 'client', {
    isExperimental: true,
  }),
  'flight-turbopack-client-browser': flightEntry('turbopack', 'browser', 'client'),
  /** With `__DEV__`: debug info, stacks, the badges of the console and the tracks of the profiler. */
  'flight-server-dev': {
    packages: ['packages/react-server', 'packages/react-server-dom-webpack'],
    renderer: 'dom-node-webpack',
    isReactServer: true,
    isDev: true,
    replace: {
      'packages/react-server/src/ReactFlightServerConfigDebugNode.js':
        'packages/react-server/src/ReactFlightServerConfigDebugNoop.js',
      'packages/react-server/src/ReactFlightStackConfigV8.js':
        'formal/host/ReactFlightStackConfig.js',
    },
  },
  'flight-client-dev': {
    packages: ['packages/react-client', 'packages/react-server-dom-webpack'],
    renderer: 'dom-node-webpack',
    isDev: true,
  },
  /**
   * The references and the module loading of the other bundlers, in one build. The
   * renderer only decides `loadChunk`, which is the one of Turbopack.
   */
  'flight-bundlers': {
    packages: [
      'packages/react-server-dom-turbopack',
      'packages/react-server-dom-parcel',
      'packages/react-server-dom-unbundled',
    ],
    renderer: 'dom-node-turbopack',
    isReactServer: true,
  },
  /** The references and the module loading of native modules. */
  'flight-esm': {
    packages: ['packages/react-server-dom-esm'],
    renderer: 'dom-node-esm',
    isReactServer: true,
  },
  /** React and what it shares with renderers, in development: `act` and the warnings. */
  'isomorphic-dev': {
    packages: [
      'packages/react',
      'packages/scheduler',
      'packages/shared',
      'packages/react-is',
      'packages/use-sync-external-store',
      'packages/use-subscription',
      'packages/react-cache',
    ],
    isDev: true,
  },
  /** The server entry of React with the features of the experimental channel, such as taint. */
  'isomorphic-experimental': {
    packages: ['packages/react', 'packages/scheduler', 'packages/shared', 'packages/react-is'],
    isReactServer: true,
    isExperimental: true,
  },
  /**
   * React DevTools, `react-debug-tools` and `react-refresh`, with the reconciler
   * that they inspect on the host of `host/ReactFiberConfig.js`.
   */
  devtools: {
    packages: [
      ...core,
      'packages/react-is',
      'packages/react-debug-tools',
      'packages/react-refresh',
      'packages/react-devtools-shared/src',
      'packages/react-devtools-facade/src',
      'packages/react-devtools-cdt-mcp/src',
      'packages/react-devtools-core/src',
      'packages/react-devtools-extensions/src',
    ],
    isDev: true,
    replace: {
      '@babel/traverse': 'formal/host/babel-traverse.js',
      'error-stack-parser': 'formal/host/error-stack-parser.js',
      'source-map-js/lib/util': 'formal/host/source-map-util.js',
      // Not replaced, but read: it writes the badge of the logs of a server.
      'react-client/src/ReactClientConsoleConfigBrowser':
        'packages/react-client/src/ReactClientConsoleConfigBrowser.js',
      // What starts the editor of the user.
      fs: 'formal/host/editor-node.js',
      path: 'formal/host/editor-node.js',
      child_process: 'formal/host/editor-node.js',
      process: 'formal/host/editor-node.js',
      'shell-quote': 'formal/host/editor-node.js',
      'packages/react-devtools-shared/src/hooks/ErrorTesterCompiled.js':
        'formal/host/error-tester.js',
      'packages/react-devtools-shared/src/hooks/parseHookNames/parseSourceAndMetadata.worker.js':
        'formal/host/hook-names-worker.js',
      'packages/react-reconciler/src/ReactFiberConfig.js': 'formal/host/ReactFiberConfig.js',
    },
    copies: {
      '@babel/traverse': {debug: 'formal/host/debug.cjs'},
      '@babel/generator': {'./source-map.js': 'formal/host/babel-source-map.cjs'},
    },
  },
  /** React Compiler. */
  compiler: {
    packages: [
      'compiler/packages/babel-plugin-react-compiler/src',
      'compiler/packages/react-compiler-runtime/src',
      'compiler/packages/make-read-only-util/src',
    ],
  },
  /** All of the compiler, from the text of a program, with small stand-ins for three packages. */
  'compiler-program': {
    packages: ['compiler/packages/babel-plugin-react-compiler/src'],
    replace: {
      'zod/v4': 'formal/host/zod.js',
      'zod-validation-error/v4': 'formal/host/zod-validation-error.js',
    },
    copies: {
      '@babel/traverse': {debug: 'formal/host/debug.cjs'},
      '@babel/generator': {'./source-map.js': 'formal/host/babel-source-map.cjs'},
    },
  },
  /** The two ESLint plugins with rules that run React Compiler, and the Babel plugin that they run. */
  'compiler-lint': {
    packages: [
      'compiler/packages/babel-plugin-react-compiler/src',
      'compiler/packages/eslint-plugin-react-compiler/src',
      'packages/eslint-plugin-react-hooks/src/shared',
    ],
    replace: {
      '@babel/core': 'formal/host/babel-transform.js',
      'babel-plugin-react-compiler': 'compiler/packages/babel-plugin-react-compiler/src/index.ts',
      'babel-plugin-react-compiler/src':
        'compiler/packages/babel-plugin-react-compiler/src/index.ts',
      'babel-plugin-react-compiler/src/CompilerError':
        'compiler/packages/babel-plugin-react-compiler/src/CompilerError.ts',
      'flow-parser': 'formal/host/flow-parser.js',
      'hermes-parser': 'formal/host/flow-parser.js',
      util: 'formal/host/compiler-util.js',
      'zod/v4': 'formal/host/zod.js',
      'zod-validation-error/v4': 'formal/host/zod-validation-error.js',
    },
    copies: {
      '@babel/traverse': {debug: 'formal/host/debug.cjs'},
      '@babel/generator': {'./source-map.js': 'formal/host/babel-source-map.cjs'},
    },
  },
  /** The passes of React Compiler one by one, with an index that doesn't load the whole package. */
  'compiler-passes': {
    packages: ['compiler/packages/babel-plugin-react-compiler/src'],
    replace: {
      'compiler/packages/babel-plugin-react-compiler/src/index.ts': 'formal/host/compiler-index.js',
      'compiler/packages/babel-plugin-react-compiler/src/HIR/index.ts':
        'formal/host/compiler-hir-index.js',
    },
    expose: {
      'compiler/packages/babel-plugin-react-compiler/src/Inference/InferMutationAliasingEffects.ts':
        ['InferenceState', 'mergeValueKinds'],
    },
  },
  /** The rules of eslint-plugin-react-hooks that aren't React Compiler. */
  'hooks-lint': {
    packages: [
      'packages/eslint-plugin-react-hooks/src/code-path-analysis',
      'packages/eslint-plugin-react-hooks/src/rules',
    ],
  },
};
