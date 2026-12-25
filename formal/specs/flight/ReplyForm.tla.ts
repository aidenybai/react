// @mutant react-server/src/ReactFlightReplyBackingFormData.js :: backingStore.keyPointer = i; => backingStore.keyPointer = 0;
import '../../host/web.js';
import * as Backing from '../../.source/flight-server/packages/react-server/src/ReactFlightReplyBackingFormData.js';

/**
 * The index of the fields of a reply gives what a search through all fields
 * gives: the last string, the last file and the entries of a stream for a name,
 * and the forms in the order in which the client wrote them.
 */
type Name = 'x1' | 'xS1' | 'x_1_a' | 'x_2_a';
const limits = {fields: 3, forms: 2};
const {appendBackingEntry, consumeBackingEntries, createBackingFormData} = Backing as any;
const {getBackingBlob, getBackingString, getStreamChunks} = Backing as any;

let fields: Array<{name: Name; value: any}> = [];
let forms: Array<string> = [];
let expected: Array<string> = [];
let consumed = 0;
const start = new FormData();
start.append('1', 'of another form');
let index = createBackingFormData(start, 'x');

export const add = (name: Name, isFile: boolean) => {
  if (fields.length === limits.fields || (isFile && name !== 'x1')) return;
  const value = isFile ? new Blob([`${fields.length}`]) : `${fields.length}`;
  fields = [...fields, {name, value}];
  appendBackingEntry(index, value, name);
};
/** What a reference to a form does. */
export const consume = (id: 1 | 2) => {
  if (forms.length === limits.forms) return;
  const text = (entries: Iterable<[string, any]>) => [...entries].map(([key]) => key).join();
  const waiting = fields.filter(({name}) => name[1] === '_').slice(consumed);
  const end = waiting.findIndex(({name}) => !name.startsWith(`x_${id}_`));
  const block = end === -1 ? waiting : waiting.slice(0, end);
  consumed += block.length;
  expected = [...expected, text(block.map(({name, value}) => [name.slice(4), value]))];
  forms = [...forms, text(consumeBackingEntries(index, `x_${id}_`).entries())];
};

const all = (name: Name, isFile: boolean) =>
  fields.filter(field => field.name === name && (typeof field.value !== 'string') === isFile);
export const findsFields = () =>
  getBackingString(index, 'x1') === all('x1', false).at(-1)?.value &&
  getBackingBlob(index, 'x1') === all('x1', true).at(-1)?.value;
export const findsStreams = () =>
  (getStreamChunks(index, 'xS1') ?? []).join() ===
  all('xS1', false)
    .map(({value}) => value)
    .join();
/** The prefix belongs to the caller: a field without it isn't part of the reply. */
export const ignoresOthers = () => getBackingString(index, '1') === undefined;
export const formsKeepTheirEntries = () => forms.join(';') === expected.join(';');
