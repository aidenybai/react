// @mutant react-server/src/ReactFlightActionServer.js :: formData.append(key, value); => formData.append(key + key, value);
import * as ActionServer from '../../.source/flight-server/packages/react-server/src/ReactFlightActionServer.js';
import {bundler} from '../../src/flight-client.ts';
import {Client} from '../../src/flight-reply.ts';

/**
 * A form whose action is a server function, submitted before the page has its
 * JavaScript. The function runs with its bound arguments and then the fields of
 * the form, without those that React adds, and `useActionState` gets its state.
 */
const {decodeAction, decodeFormState} = ActionServer as any;
/** The text of an argument. The one of a date is in UTC. */
const show = (value: unknown) => (value instanceof Date ? value.toISOString() : String(value));
bundler.modules.module = {
  save: (...args: Array<any>) => {
    const form = args.at(-1);
    return [...args.slice(0, -1).map(show), ...[...form.entries()].map(pair => pair.join('='))];
  },
};
const manifest = {'module#save': {id: 'module', chunks: [], name: 'save'}};
const original = (Client.registerServerReference as any)(() => {}, 'module#save');

const bounds = {none: null, empty: [], one: ['a'], more: [1, new Date(0), '$2']};
let bound!: keyof typeof bounds;
let withState!: boolean;

const getAction = () => {
  const args = bounds[bound];
  return args === null ? original : original.bind(null, ...args);
};
const action = getAction();
let form: any = null;
let result: any = null;
let state: any = undefined;

/** What the server renderer writes into the form. It suspends until the arguments are encoded. */
export const render = () => {
  if (form !== null) return;
  let fields: any;
  try {
    fields = action.$$FORM_ACTION('p');
  } catch {
    return;
  }
  form = new FormData();
  form.append('name', 'Ada');
  form.append(fields.name, '');
  fields.data?.forEach((value: any, key: string) => form.append(key, value));
  if (withState) form.append('$ACTION_KEY', 'path');
};
export const submit = () => {
  if (form === null || result !== null) return;
  decodeAction(form, manifest).then((run: () => unknown) => {
    result = run();
  });
  decodeFormState('new state', form, manifest).then((value: unknown) => {
    state = value;
  });
};

const args = () => (bounds[bound] ?? []).map(show);
export const runsWithItsArguments = () =>
  result === null || result.join('|') === [...args(), 'name=Ada'].join('|');
export const stateFindsItsForm = () => {
  if (state === undefined) return true;
  // The state is the last of the bound arguments, and isn't part of the signature.
  if (!withState || args().length === 0) return state === null || bound === 'empty';
  return state.join() === ['new state', 'path', 'module#save', args().length - 1].join();
};
