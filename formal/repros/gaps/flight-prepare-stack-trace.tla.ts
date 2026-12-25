/**
 * `Error.prepareStackTrace`, with which React's server reads the call sites of an error in
 * development: "tla-ts can't run a program's Error.prepareStackTrace".
 */
let sites = -1;
export const read = () => {
  const previous = Error.prepareStackTrace;
  Error.prepareStackTrace = (_error, trace) => {
    sites = trace.length;
    return '';
  };
  String(new Error('here').stack);
  Error.prepareStackTrace = previous;
};
export const isCounted = () => sites === -1 || sites > 0;
