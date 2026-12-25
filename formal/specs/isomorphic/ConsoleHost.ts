/**
 * A console for React and for the specs, as tla-ts has none. Import it before a
 * module that uses the console.
 */
const log = () => {};

(globalThis as any).console = {log, error: log, warn: log, info: log};
