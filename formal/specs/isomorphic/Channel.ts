/** `MessageChannel` on the event loop of `World.ts`. Import it before React. */
import '../../src/World.ts';

class ModelChannel {
  readonly port1: {onmessage: (() => void) | null} = {onmessage: null};
  readonly port2 = {
    postMessage: () => {
      setImmediate(() => this.port1.onmessage?.());
    },
  };
}

(globalThis as any).MessageChannel = ModelChannel;
// `enqueueTask` hides a `require` from bundlers with a random number, which a check can't read.
Math.random = () => 0.5;
