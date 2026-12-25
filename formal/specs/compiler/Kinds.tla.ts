// @mutant babel-plugin-react-compiler/src/Inference/InferMutationAliasingEffects.js :: mergedValues.add(otherValue); => ;
// @mutant babel-plugin-react-compiler/src/Inference/InferMutationAliasingEffects.js :: new Set([...prevValues, ...values]) => new Set(values)
// @mutant babel-plugin-react-compiler/src/Inference/InferMutationAliasingEffects.js :: // frozen | mutable => return ValueKind.Mutable;
import {
  InferenceState,
  mergeValueKinds,
} from '../../.source/compiler-passes/compiler/packages/babel-plugin-react-compiler/src/Inference/InferMutationAliasingEffects.js';
import {check} from '../../src/World.ts';

/** `InferenceState`, one call at a time. `Values.tla.ts` and `Functions.tla.ts` run the whole pass. */

type Variable = 1 | 2;
type Site = 1 | 2;
/** `mergesAnyWay` has the other kinds. */
type Made = 'mutable' | 'frozen';
const variables: ReadonlyArray<Variable> = [1, 2];
const sites: ReadonlyArray<Site> = [1, 2];
/** Enough to make two values, let branches meet, and freeze one. A change comes last. */
const LAST = 4;

const values = new Map(sites.map(site => [site, {kind: 'Primitive', value: site, loc: null}]));
const env = {
  config: {
    enablePreserveExistingMemoizationGuarantees: false,
    enableTransitivelyFreezeFunctionExpressions: false,
  },
};
const getPlace = (variable: Variable): any => ({
  kind: 'Identifier',
  identifier: {
    id: variable,
    name: null,
    type: {kind: 'Poly'},
    scope: null,
    mutableRange: {start: 0, end: 0},
  },
  loc: null,
});
const reason = 'other';

let state: any = (InferenceState as any).empty(env, false);
let saved: any = state.clone();
let holds: ReadonlyArray<number> = [0, 0];
let frozen: ReadonlyArray<number> = [];
let isJoined = false;
let told: readonly [boolean, boolean, string] = [false, false, 'none'];
let steps = 0;
let isSaved = false;

const getHeld = (variable: Variable) => holds[variable - 1];
const hold = (variable: Variable, object: number) => {
  holds = holds.map((own, index) => (index === variable - 1 ? object : own));
};
const isKnown = (variable: Variable): boolean => state.isDefined(getPlace(variable));
const getKind = (variable: Variable): string => state.kind(getPlace(variable)).kind;
const getSites = (own: any, variable: Variable): Array<number> =>
  own.isDefined(getPlace(variable))
    ? own.values(getPlace(variable)).map((value: any) => value.value)
    : [];
const getOther = (variable: Variable): Variable => (variable === 1 ? 2 : 1);
/** A place whose last value nothing but the variable has, and first one that no branch knows. */
const findFree = (variable: Variable): Site | undefined => {
  const other = getOther(variable);
  const free = sites.filter(
    site => getHeld(other) !== site && !getSites(state, other).includes(site),
  );
  return free.find(site => !variables.some(own => getSites(saved, own).includes(site))) ?? free[0];
};
const make = (variable: Variable, site: Site, kind: string) => {
  state.initialize(values.get(site), {kind, reason: new Set([reason])});
  state.define(getPlace(variable), values.get(site));
};

export const create = (variable: Variable, kind: Made) => {
  const site = findFree(variable);
  if (steps >= LAST || site === undefined || (steps === 0 && (variable === 2 || kind === 'frozen')))
    return;
  steps++;
  make(variable, site, kind);
  hold(variable, site);
  frozen = frozen.filter(own => own !== site);
  if (kind === 'frozen') frozen = [...frozen, site].sort();
};

export const assign = (variable: Variable) => {
  const from = getOther(variable);
  if (steps >= LAST || !isKnown(from)) return;
  const kind = getKind(from);
  if (kind === 'frozen') {
    const site = findFree(variable);
    if (site === undefined) return;
    make(variable, site, kind);
  } else {
    state.assign(getPlace(variable), getPlace(from));
  }
  steps++;
  hold(variable, getHeld(from));
};

/** That it may also stay what it was is in `Kinds.tla`. */
export const maybeAssign = (variable: Variable) => {
  const from = getOther(variable);
  if (steps >= LAST || !isKnown(variable) || !isKnown(from)) return;
  steps++;
  state.appendAlias(getPlace(variable), getPlace(from));
  hold(variable, getHeld(from));
  isJoined = true;
};

export const freeze = (variable: Variable) => {
  if (steps >= LAST || !isKnown(variable)) return;
  steps++;
  const mayChange = getKind(variable) !== 'frozen';
  check(state.freeze(getPlace(variable), reason) === mayChange, 'says whether it was frozen');
  const object = getHeld(variable);
  if (object !== 0 && !frozen.includes(object)) frozen = [...frozen, object].sort();
};

export const change = (variable: Variable, isSure: boolean) => {
  if (steps > LAST || !isKnown(variable)) return;
  steps = LAST + 1;
  const isFrozen = frozen.includes(getHeld(variable));
  told = [
    isFrozen,
    isSure,
    state.mutate(isSure ? 'Mutate' : 'MutateConditionally', getPlace(variable)),
  ];
};

export const save = () => {
  if (steps >= LAST || steps === 0 || isSaved) return;
  isSaved = true;
  steps++;
  saved = state.clone();
};

export const join = () => {
  if (steps >= LAST || !isSaved) return;
  steps++;
  state = state.merge(saved) ?? state;
  // It may still return another state, for frozen and maybe frozen, but one with the same in it.
  const again = state.merge(saved) ?? state;
  check(
    sites.every(site => getKinds(again).get(site) === getKinds(state).get(site)),
    'the same state again changes nothing, so a loop ends',
  );
  isJoined = true;
};

const getKinds = (own: any) => {
  const known: Record<string, any> = own.debug().values;
  const kinds = new Map<number, string>(sites.map(site => [site, 'none']));
  for (const {abstract, value} of Object.values(known)) {
    kinds.set(Number(String(value).match(/\d+/)![0]), abstract.kind);
  }
  return kinds;
};
const getAllSites = (own: any) =>
  new Map(variables.map(variable => [variable, new Set(getSites(own, variable))]));

/** @refines ./Kinds.tla */
export const refinesKinds = () => ({
  kinds: getKinds(state),
  sites: getAllSites(state),
  savedKinds: getKinds(saved),
  savedSites: getAllSites(saved),
  holds: new Map(variables.map(variable => [variable, getHeld(variable)])),
  frozen: new Set(frozen),
  isJoined,
  told,
});

const kinds = ['primitive', 'global', 'mutable', 'context', 'frozen', 'maybefrozen'] as const;
type Kind = (typeof kinds)[number];
/** The algebra that `KindsProofs.tla` has for `Merge`, on the real function. */
export const mergesAnyWay = (one: Kind) => {
  if (steps > 0) return;
  const merge = mergeValueKinds as any as (a: Kind, b: Kind) => Kind;
  check(merge(one, one) === one, 'the same twice');
  for (const two of kinds) {
    const both = merge(one, two);
    check(both === merge(two, one), 'the order of two');
    check(
      kinds.every(three => merge(both, three) === merge(one, merge(two, three))),
      'the order of three',
    );
  }
};
