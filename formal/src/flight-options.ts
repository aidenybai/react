/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */
/** What each option of the entries of a bundler does. */
import {loadScript, run} from './flight-platform.ts';
import {Reader, type Seen} from './flight-reader.ts';
import {CountingSignal} from './flight-signal.ts';

export type Option =
  | 'prefix'
  | 'digest'
  | 'temporary'
  | 'limit'
  | 'partial'
  | 'nonce'
  | 'formAction';

export interface OptionEntries {
  readonly Server: any;
  readonly Client: any;
  /** React for server components, and `react-dom` of the client if it renders HTML. */
  readonly React: any;
  readonly DOM?: any;
  /** Renders a model with options for the server, and reads it with options for the client. */
  readonly send: (model: unknown, server: object, client: object) => PromiseLike<any>;
  /** What `decodeReply` gets between the body and the options. */
  readonly reply: ReadonlyArray<unknown>;
  readonly button: unknown;
  /** The file that the client preloads for the button. */
  readonly file: string;
  readonly isPrerender: boolean;
}

const never = new Promise(() => {});
const local = () => 'only on the client';

export class OptionCheck {
  private readonly entries: OptionEntries;
  private readonly option: Option;
  private readonly seen: Array<unknown> = [];
  private readonly reader = new Reader();
  private readonly root: Seen;
  /** A renderer of HTML gives its scripts to `react-dom`. A browser has no form action either. */
  private readonly isMissing: boolean;

  constructor(entries: OptionEntries, option: Option) {
    this.entries = entries;
    this.option = option;
    this.isMissing = entries.DOM === undefined && (option === 'nonce' || option === 'formAction');
    this.root = this.reader.read(Promise.resolve(this.isMissing ? null : this.start()));
  }

  private start(): unknown {
    const {Client, DOM, React, Server, button, reply, send} = this.entries;
    const {seen} = this;
    switch (this.option) {
      case 'prefix': {
        const Page = () => [React.useId(), React.useId()];
        return send(React.createElement(Page, null), {identifierPrefix: 'app-'}, {});
      }
      case 'digest': {
        const onError = (error: unknown) => {
          seen.push(error);
          return 'the digest';
        };
        const failure = Promise.reject('failed');
        failure.catch(() => {});
        return send(failure, {onError}, {});
      }
      case 'temporary': {
        const client = Client.createTemporaryReferenceSet();
        const server = Server.createTemporaryReferenceSet();
        return Client.encodeReply([local, 'text'], {temporaryReferences: client})
          .then((body: unknown) =>
            Server.decodeReply(body, ...reply, {temporaryReferences: server}),
          )
          .then(([value, text]: Array<unknown>) =>
            send({back: value, text}, {temporaryReferences: server}, {temporaryReferences: client}),
          );
      }
      case 'limit': {
        const list = ['a', 'b', 'c', 'd'];
        const decode = (arraySizeLimit: number) => (body: unknown) =>
          Promise.resolve(Server.decodeReply(body, ...reply, {arraySizeLimit}));
        const encode = () => Client.encodeReply([list, list, list]);
        return Promise.resolve({
          refused: encode().then(decode(5)),
          accepted: encode().then(decode(100)),
        });
      }
      case 'partial': {
        const signal = new CountingSignal();
        const root = send(
          {now: 'now', never},
          {signal, onError: () => {}},
          {unstable_allowPartialStream: true},
        );
        setImmediate(() => signal.abort(new Error('aborted')));
        return root;
      }
      case 'nonce': {
        const preinit = (href: string, {nonce}: any) => void seen.push(href, nonce);
        DOM.d = {...DOM.d, X: preinit, M: preinit};
        return send({button}, {}, {nonce: 'the nonce'});
      }
      case 'formAction': {
        const save = Server.registerServerReference(() => {}, 'file:///app/actions', 'save');
        const encodeFormAction = (id: string, args: Promise<unknown>) => ({id, args});
        const sent = send({save: save.bind(null, 1)}, {}, {encodeFormAction});
        return Promise.resolve(sent).then(({save}) => save.$$FORM_ACTION('prefix'));
      }
    }
  }

  run(): void {
    run();
  }
  load(): void {
    loadScript();
  }

  isRight(): boolean {
    const {isMissing, option, root, seen} = this;
    const {state, value} = root as any;
    if (isMissing) return state === 'value';
    switch (option) {
      case 'prefix':
        return state === 'value' && value.join() === '_app-S_1_,_app-S_2_';
      case 'digest':
        return state === 'error' && value.digest === 'the digest' && seen.join() === 'failed';
      case 'temporary':
        return state === 'value' && value.back === local && value.text === 'text';
      case 'limit':
        return (
          state === 'value' &&
          value.refused.state === 'error' &&
          value.accepted.state === 'value' &&
          value.accepted.value.join() === 'a,b,c,d,a,b,c,d,a,b,c,d'
        );
      case 'partial':
        // A render says that it was aborted. A prerender leaves it out, and so does the client.
        return (
          state === 'value' &&
          value.now === 'now' &&
          value.never.state === (this.entries.isPrerender ? 'waiting' : 'error')
        );
      case 'nonce':
        return (
          state === 'value' &&
          value.button === 'the button' &&
          seen.join() === `${this.entries.file},the nonce`
        );
      case 'formAction':
        return (
          state === 'value' &&
          value.id === 'file:///app/actions#save' &&
          value.args.value?.[0] === 1
        );
    }
  }
  /** While an aborted value is missing, the client may wait for it. */
  neverGivesSomethingElse(): boolean {
    if (this.option === 'partial') return true;
    return this.root.state === 'waiting' || this.reader.waiting > 0 || this.isRight();
  }
}
