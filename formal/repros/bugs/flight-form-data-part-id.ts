/**
 * `encodeReply` supports `FormData` anywhere in the arguments of a server function. When it gets
 * the id 10 or more, because of other parts before it, it arrives empty.
 *
 * `ReactFlightReplyClient` refers to the part in hexadecimal (`$Ka`), but writes its entries under
 * the decimal id (`_10_name`), and `ReactFlightReplyServer` looks for them under `a`.
 *
 * Known: the open pull request react/react#38296 has a fix.
 */
import {browser, server} from '../../src/flight-packages.ts';

const send = async (count: number) => {
  const data = new FormData();
  data.append('name', 'Ada');
  const maps = Array.from({length: count}, (_, index) => new Map([[index, index]]));
  const body = await browser.encodeReply([...maps, data]);
  const args = await server.decodeReply(body, {});
  return [...args[count].entries()].join();
};

const few = await send(2);
const many = await send(9);
console.log('After 2 other parts:', few);
console.log('After 9 other parts:', many);
process.exit(few === 'name,Ada' && many !== few ? 1 : 0);
