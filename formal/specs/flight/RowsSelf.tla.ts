// @mutant react-client/src/ReactFlightClient.js :: if (handler.deps !== 0 || handler.errored) { => if (handler.errored) {
import {createRows, type Row} from '../../src/flight-rows.ts';

/**
 * Rows 1 to 3 of a response, where each row refers to itself, and to the next one,
 * in every order of arrival, with a reader that comes at any time.
 */
const rows = createRows({1: [1, 2], 2: [2, 3], 3: [3]});

export const arrive = (row: Row) => rows.arrive(row);
export const fail = (row: Row) => rows.fail(row);
export const close = () => rows.close();
export const read = (row: Row) => rows.read(row);

/** @refines ./Rows.tla */
export const refinesRows = () => rows.refinesRows();
