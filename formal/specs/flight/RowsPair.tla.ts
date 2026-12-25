// @mutant react-client/src/ReactFlightClient.js :: return reference.handler; => return null;
// @mutant react-client/src/ReactFlightClient.js :: if (handler.deps !== 0 || handler.errored) { => if (handler.errored) {
import {createRows, type Row} from '../../src/flight-rows.ts';

/**
 * Rows 1 to 3 of a response, where two rows refer to each other, and a third one to both,
 * in every order of arrival, with a reader that comes at any time.
 *
 * A cycle of rows has at most two rows here, and they refer to no other row:
 * else a reader can see a value with a `null` that is filled in later. It is the
 * cause of `repros/bugs/flight-set-with-itself.ts`. All 512 graphs of three rows
 * were tried in Node, and no other graph fails.
 */
const rows = createRows({1: [2], 2: [1], 3: [1, 2]});

export const arrive = (row: Row) => rows.arrive(row);
export const fail = (row: Row) => rows.fail(row);
export const close = () => rows.close();
export const read = (row: Row) => rows.read(row);

/** @refines ./Rows.tla */
export const refinesRows = () => rows.refinesRows();
