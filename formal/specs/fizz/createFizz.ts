/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** Fizz with a destination that records what it gets, for each build that a spec needs. */
import {world} from '../../src/World.ts';

/** A thenable that the model settles. Its listeners run at once, as `use` allows. */
export class Deferred {
  private readonly listeners: Array<[(value: unknown) => void, (error: unknown) => void]> = [];
  private result: {value?: unknown; error?: unknown} | undefined = undefined;

  then(resolve: (value: unknown) => void, reject: (error: unknown) => void): void {
    if (this.result === undefined) this.listeners.push([resolve, reject]);
    else if ('error' in this.result) reject(this.result.error);
    else resolve(this.result.value);
  }
  get isSettled(): boolean {
    return this.result !== undefined;
  }
  private settle(result: {value?: unknown; error?: unknown}): void {
    if (this.result !== undefined) return;
    this.result = result;
    world.event(() => {
      for (const [resolve, reject] of this.listeners.splice(0)) {
        if ('error' in result) reject(result.error);
        else resolve(result.value);
      }
    });
  }
  resolve(value?: unknown): void {
    this.settle({value});
  }
  reject(error: unknown): void {
    this.settle({error});
  }
}

export interface RenderOptions {
  /** The bytes after which a completed boundary is sent on its own. */
  readonly chunkSize?: number;
  readonly prefix?: string;
  readonly bootstrap?: string;
  readonly formState?: any;
  readonly onHeaders?: (headers: any) => void;
  readonly maxHeadersLength?: number;
  readonly nonce?: any;
  readonly bootstrapScripts?: Array<any>;
  readonly bootstrapModules?: Array<any>;
  /** The address of the runtime that reads data in place of scripts, in experimental builds. */
  readonly externalRuntime?: string;
  /** The `unstable_suspenseThrottle` option of experimental builds, in milliseconds. */
  readonly suspenseThrottle?: number;
}

/** The modules of one build. */
export const createFizz = (React: any, Server: any, Config: any) => {
  /** Renders its children once `on` has a value. */
  const Await = ({on, children}: {on: Deferred; children?: any}): any => {
    React.use(on);
    return children;
  };

  const Throw = ({error}: {error: unknown}): any => {
    throw error;
  };

  class Render {
    /** The callbacks that Fizz called, in order. */
    readonly calls: Array<string> = [];
    readonly request: any;
    output = '';
    /** How many writes the destination takes before it says that it is full. */
    room = Infinity;
    /** How the stream ended. */
    ended: 'open' | 'closed' | 'failed' = 'open';
    /** Writes after the end, or with a chunk that isn't text. */
    readonly problems: Array<string> = [];

    private readonly destination = {
      write: (chunk: unknown): boolean => {
        if (this.ended !== 'open') this.problems.push('write after the end');
        if (typeof chunk !== 'string') this.problems.push(`wrote ${typeof chunk}`);
        this.output += chunk;
        if (this.room > 0) this.room--;
        return this.room > 0;
      },
      end: (): void => {
        if (this.ended !== 'open') this.problems.push('ended twice');
        else this.ended = 'closed';
      },
      destroy: (): void => {
        if (this.ended !== 'open') this.problems.push('failed after the end');
        else this.ended = 'failed';
      },
    };

    private readonly callbacks = () => {
      const log = (name: string) => (error?: any) => {
        this.calls.push(error === undefined ? name : `${name} ${error?.message ?? error}`);
      };
      return [
        (error: any): string => {
          log('onError')(error);
          return `digest of ${error?.message ?? error}`;
        },
        log('onBrowserBailout'),
        log('onAllReady'),
        log('onShellReady'),
        log('onShellError'),
        log('onFatalError'),
      ];
    };

    constructor(create: (callbacks: Array<any>) => any) {
      this.request = create(this.callbacks());
      Server.startWork(this.request);
      world.runMicrotasks();
    }

    static start(element: unknown, options: RenderOptions = {}): Render {
      return new Render(callbacks => create('createRequest', element, options, callbacks));
    }
    static prerender(element: unknown, options: RenderOptions = {}): Render {
      return new Render(callbacks => create('createPrerenderRequest', element, options, callbacks));
    }
    static resume(element: unknown, postponed: any, isPrerender = false): Render {
      const state = JSON.parse(JSON.stringify(postponed));
      return new Render(callbacks =>
        Server[isPrerender ? 'resumeAndPrerenderRequest' : 'resumeRequest'](
          element,
          state,
          Config.resumeRenderState(state.resumableState, undefined),
          ...callbacks,
        ),
      );
    }

    /** What `pipe`, a drained destination and a pull of the reader do. */
    flow(room: number = Infinity): void {
      this.room = room;
      world.event(() => Server.startFlowing(this.request, this.destination));
    }
    abort(reason: unknown): void {
      world.event(() => Server.abort(this.request, reason));
    }
    get isFlowing(): boolean {
      return this.request.destination !== null;
    }
    get postponed(): any {
      return Server.getPostponedState(this.request);
    }
    count(name: string): number {
      return this.calls.filter(call => call === name || call.startsWith(`${name} `)).length;
    }
  }

  const create = (
    name: 'createRequest' | 'createPrerenderRequest',
    element: unknown,
    options: RenderOptions,
    callbacks: Array<any>,
  ): any => {
    const state = Config.createResumableState(
      options.prefix,
      options.externalRuntime,
      options.bootstrap,
      options.bootstrapScripts,
      options.bootstrapModules,
    );
    if (options.suspenseThrottle !== undefined) {
      Config.setResumableStateSuspenseThrottle(state, options.suspenseThrottle);
    }
    return Server[name](
      element,
      state,
      Config.createRenderState(
        state,
        options.nonce,
        options.externalRuntime,
        undefined,
        options.onHeaders,
        options.maxHeadersLength,
      ),
      Config.createRootFormatContext(undefined),
      options.chunkSize,
      ...callbacks,
      options.formState,
    );
  };

  return {React, Server, Config, h: React.createElement, Await, Throw, Render};
};
