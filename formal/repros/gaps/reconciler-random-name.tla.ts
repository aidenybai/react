/**
 * `shared/enqueueTask.js` hides a name from bundlers this way. Node always gives "require". tla-ts
 * stops: "can't read a value made from Math.random, which the host picks at random".
 */
let name = 'none';

export const pick = () => {
  name = ('require' + Math.random()).slice(0, 7);
};

export const isTheSame = () => name === 'none' || name === 'require';
