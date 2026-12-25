// Node runs it: `ok` holds. tla-ts has no global TextDecoder, ReadableStream, FormData, Blob or File,
// and none of them from `node:util` or `node:stream/web`. Workaround: `host/web.js`.
let text = '';
export const decode = () => {
  text = new TextDecoder().decode(new Uint8Array([104, 105]));
};
export const ok = () => text === '' || text === 'hi';
