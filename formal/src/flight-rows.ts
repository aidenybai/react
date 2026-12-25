/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

/** The rows of a response, for `Rows.tla`. */
import {createResponse} from './flight-client.ts';

export type Row = 1 | 2 | 3;
type Answer = 'none' | 'waiting' | 'value' | 'error' | 'twice' | 'wrong';

const rows: Array<Row> = [1, 2, 3];

/** One of the graphs of rows, with a reader for each row. A row has the ids of the rows that it refers to. */
export const createRows = (refs: Record<Row, Array<Row>>) => {
  let arrived: Array<Row> = [];
  let failed: Array<Row> = [];
  let answers: Record<Row, Answer> = {1: 'none', 2: 'none', 3: 'none'};
  const response = createResponse();
  const isNew = (row: Row): boolean => !arrived.includes(row) && !failed.includes(row);

  const arrive = (row: Row) => {
    if (!isNew(row)) return;
    arrived = [...arrived, row].sort();
    const fields = refs[row].map(other => `,"to${other}":"$${other}"`);
    response.write(`${row}:{"id":${row}${fields.join('')}}\n`);
  };

  const fail = (row: Row) => {
    if (!isNew(row)) return;
    failed = [...failed, row].sort();
    response.write(`${row}:E{"digest":"${row}"}\n`);
  };

  const close = () => {
    if (arrived.length + failed.length === rows.length) return;
    failed = rows.filter(row => !arrived.includes(row));
    response.fail(new Error('closed'));
  };

  /** Whether the value of a row and all that it reaches is what the server sent. */
  const isRight = (value: any, row: Row, seen: Array<Row> = []): boolean =>
    seen.includes(row) ||
    (value !== null &&
      typeof value === 'object' &&
      value.id === row &&
      Object.keys(value).length === 1 + refs[row].length &&
      refs[row].every(other => isRight(value[`to${other}`], other, [...seen, row])));

  const read = (row: Row) => {
    if (answers[row] !== 'none') return;
    answers[row] = 'waiting';
    const answer = (next: Answer) => {
      answers[row] = answers[row] === 'waiting' ? next : 'twice';
    };
    response.row(row).then(
      (value: unknown) => answer(isRight(value, row) ? 'value' : 'wrong'),
      () => answer('error'),
    );
  };

  const refinesRows = () => ({
    refs: new Map(rows.map(row => [row, new Set(refs[row])])),
    arrived: new Set(arrived),
    failed: new Set(failed),
    reader: new Map(rows.map(row => [row, answers[row]])),
  });
  return {arrive, fail, close, read, refinesRows};
};
