// @mutant react-client/src/ReactFlightClient.js :: const length = chunk.byteLength - i; => const length = chunk.byteLength - i - (rowState === ROW_CHUNK_BY_LENGTH ? 1 : 0);
import {createResponse} from '../../src/flight-client.ts';

/**
 * The bytes of one response in pieces of one to four bytes, cut anywhere: in an
 * id, a tag, a length, a character of two bytes, or a typed array with a byte
 * that looks like the end of a row.
 */
type Row = 0 | 2 | 4 | 10;
type Answer = 'waiting' | 'value' | 'error' | 'twice' | 'wrong';

const encoder = new TextEncoder();
/** The server sends a text or a typed array before the model that refers to it, as here. */
const parts: Array<{id: Row; bytes: Array<number>; isRight: (value: any) => boolean}> = [
  {
    id: 2,
    bytes: [...encoder.encode('1:T3,é\n2:["$1"]\n')],
    isRight: value => value.length === 1 && value[0] === 'é\n',
  },
  {
    id: 4,
    bytes: [...encoder.encode('3:o2,'), 10, 58, ...encoder.encode('4:["$3"]\n')],
    isRight: value => value[0] instanceof Uint8Array && value[0].join() === '10,58',
  },
  {id: 10, bytes: [...encoder.encode('a:"é"\n')], isRight: value => value === 'é'},
  {id: 0, bytes: [...encoder.encode('0:[1]\n')], isRight: value => value.join() === '1'},
];
/** The spec names a row by the place of its last byte. */
const ends = parts.map((_, index) =>
  parts.slice(0, index + 1).reduce((sum, part) => sum + part.bytes.length, 0),
);
const bytes = new Uint8Array(parts.flatMap(part => part.bytes));

let received = 0;
let isClosed = false;
let answers: Record<Row, Answer> = {0: 'waiting', 2: 'waiting', 4: 'waiting', 10: 'waiting'};
const response = createResponse();
for (const {id, isRight} of parts) {
  const answer = (next: Answer) => {
    answers[id] = answers[id] === 'waiting' ? next : 'twice';
  };
  response.row(id).then(
    (value: unknown) => answer(isRight(value) ? 'value' : 'wrong'),
    () => answer('error'),
  );
}

export const receive = (count: 1 | 2 | 3 | 4) => {
  if (isClosed || received + count > bytes.length) return;
  response.writeBytes(bytes.slice(received, received + count));
  received += count;
};

export const close = () => {
  if (isClosed) return;
  isClosed = true;
  response.close();
};

/** @refines ./RowParser.tla */
export const refinesRowParser = () => ({
  received,
  row: new Map(parts.map(({id}, index) => [ends[index], answers[id]])),
});
