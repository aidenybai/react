/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
  assertConsistentIdentifiers,
  assertTerminalSuccessorsExist,
  assertValidBlockNesting,
  assertValidMutableRanges,
  buildReactiveScopeTerminalsHIR,
  Effect,
  Environment,
  GeneratedSource,
  InstructionKind,
  makeBlockId,
  makeDeclarationId,
  makeInstructionId,
  makeType,
  mergeConsecutiveBlocks,
  mergeOverlappingReactiveScopesHIR,
  validateEnvironmentConfig,
} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/HIR/index.js';
import {
  computeDominatorTree,
  computePostDominatorTree,
} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/HIR/Dominator.js';
import {propagateScopeDependenciesHIR} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/HIR/PropagateScopeDependenciesHIR.js';
import {
  eliminateRedundantPhi,
  enterSSA,
} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/SSA/index.js';
import {
  constantPropagation,
  deadCodeElimination,
} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/Optimization/index.js';
import {inferTypes} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/TypeInference/index.js';
import {
  analyseFunctions,
  inferReactivePlaces,
} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/Inference/index.js';
import {inferMutationAliasingEffects} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/Inference/InferMutationAliasingEffects.js';
import {inferMutationAliasingRanges} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/Inference/InferMutationAliasingRanges.js';
import {
  buildReactiveFunction,
  inferReactiveScopeVariables,
  mergeReactiveScopesThatInvalidateTogether,
  pruneNonEscapingScopes,
  pruneUnusedScopes,
} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/ReactiveScopes/index.js';
import {
  validateHooksUsage,
  validateNoCapitalizedCalls,
  validateNoRefAccessInRender,
} from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/Validation/index.js';
import DisjointSet from '../.react-esm/compiler/packages/babel-plugin-react-compiler/src/Utils/DisjointSet.js';

export {
  analyseFunctions,
  assertConsistentIdentifiers,
  assertTerminalSuccessorsExist,
  assertValidBlockNesting,
  assertValidMutableRanges,
  buildReactiveFunction,
  buildReactiveScopeTerminalsHIR,
  computeDominatorTree,
  computePostDominatorTree,
  constantPropagation,
  deadCodeElimination,
  DisjointSet,
  Effect,
  eliminateRedundantPhi,
  enterSSA,
  Environment,
  GeneratedSource,
  inferMutationAliasingEffects,
  inferMutationAliasingRanges,
  inferReactivePlaces,
  inferReactiveScopeVariables,
  inferTypes,
  InstructionKind,
  makeBlockId,
  makeDeclarationId,
  makeInstructionId,
  makeType,
  mergeConsecutiveBlocks,
  mergeOverlappingReactiveScopesHIR,
  mergeReactiveScopesThatInvalidateTogether,
  propagateScopeDependenciesHIR,
  pruneNonEscapingScopes,
  pruneUnusedScopes,
  validateEnvironmentConfig,
  validateHooksUsage,
  validateNoCapitalizedCalls,
  validateNoRefAccessInRender,
};

export interface CompilerIdentifier {
  id: number;
  declarationId: number;
  name: {kind: 'named'; value: string} | null;
  mutableRange: {start: number; end: number};
  scope: {
    id: number;
    range: {start: number; end: number};
    dependencies: Set<unknown>;
    declarations: Map<number, unknown>;
  } | null;
  type: {kind: string};
  loc: unknown;
}

export interface CompilerPlace {
  kind: 'Identifier';
  identifier: CompilerIdentifier;
  effect: unknown;
  reactive: boolean;
  loc: unknown;
}

export interface CompilerBasicBlock {
  kind: 'block' | 'value' | 'loop' | 'sequence' | 'catch';
  id: number;
  instructions: Array<{
    id: number;
    lvalue: CompilerPlace;
    value: Record<string, unknown>;
    loc: unknown;
    effects: unknown;
  }>;
  terminal: Record<string, unknown>;
  preds: Set<number>;
  phis: Set<{
    id: number;
    place: CompilerPlace;
    operands: Map<number, CompilerPlace>;
  }>;
}

export interface CompilerHIRFunction {
  env: {
    nextIdentifierId: number;
    nextBlockId: number;
    hasErrors: () => boolean;
  };
  id: string;
  fnType: 'Component' | 'Hook' | 'Other';
  params: CompilerPlace[];
  returns: CompilerPlace;
  context: CompilerPlace[];
  body: {entry: number; blocks: Map<number, CompilerBasicBlock>};
  generator: boolean;
  async: boolean;
  directives: string[];
  aliasingEffects: unknown;
  loc: unknown;
}

export function createCompilerEnv(
  fnType: 'Component' | 'Hook' | 'Other' = 'Component',
): CompilerHIRFunction['env'] {
  const config = validateEnvironmentConfig({});
  return new Environment(
    null,
    fnType,
    'client',
    config,
    new Set(),
    null,
    null,
    'formal.tsx',
    '',
    {},
  ) as CompilerHIRFunction['env'];
}

export function makeCompilerId(
  env: CompilerHIRFunction['env'],
  name: string | null,
): CompilerIdentifier {
  const id = env.nextIdentifierId;
  return {
    id,
    declarationId: makeDeclarationId(id),
    name: name !== null ? {kind: 'named', value: name} : null,
    mutableRange: {start: makeInstructionId(0), end: makeInstructionId(0)},
    scope: null,
    type: makeType(),
    loc: GeneratedSource,
  };
}

export function makeCompilerPlace(identifier: CompilerIdentifier): CompilerPlace {
  return {
    kind: 'Identifier',
    identifier,
    effect: Effect.Unknown,
    reactive: false,
    loc: GeneratedSource,
  };
}

/**
 * Builds a real branching diamond CFG (`if (cond) { x = 1 } else { x = 2 } return x`)
 * suitable for testing Dominator, EnterSSA, EliminateRedundantPhi, and ConstantPropagation.
 */
export function buildDiamondBranchHIR(sameBranchValue: boolean): CompilerHIRFunction {
  const env = createCompilerEnv('Component');
  const condId = makeCompilerId(env, 'cond');
  const xId = makeCompilerId(env, 'x');
  const t0 = makeCompilerId(env, null);
  const t1 = makeCompilerId(env, null);
  const t2 = makeCompilerId(env, null);
  const t3 = makeCompilerId(env, null);
  const t4 = makeCompilerId(env, null);
  const t5 = makeCompilerId(env, null);
  const t6 = makeCompilerId(env, null);
  const retId = makeCompilerId(env, null);

  const b0 = env.nextBlockId;
  const b1 = env.nextBlockId;
  const b2 = env.nextBlockId;
  const b3 = env.nextBlockId;

  const blocks = new Map<number, CompilerBasicBlock>([
    [
      b0,
      {
        kind: 'block',
        id: b0,
        instructions: [
          {
            id: makeInstructionId(1),
            lvalue: makeCompilerPlace(t0),
            value: {kind: 'Primitive', value: 0, loc: GeneratedSource},
            loc: GeneratedSource,
            effects: null,
          },
          {
            id: makeInstructionId(2),
            lvalue: makeCompilerPlace(t1),
            value: {
              kind: 'StoreLocal',
              lvalue: {kind: InstructionKind.Let, place: makeCompilerPlace(xId)},
              value: makeCompilerPlace(t0),
              type: null,
              loc: GeneratedSource,
            },
            loc: GeneratedSource,
            effects: null,
          },
        ],
        terminal: {
          kind: 'if',
          test: makeCompilerPlace(condId),
          consequent: b1,
          alternate: b2,
          fallthrough: b3,
          id: makeInstructionId(3),
          loc: GeneratedSource,
        },
        preds: new Set(),
        phis: new Set(),
      },
    ],
    [
      b1,
      {
        kind: 'block',
        id: b1,
        instructions: [
          {
            id: makeInstructionId(4),
            lvalue: makeCompilerPlace(t2),
            value: {kind: 'Primitive', value: 1, loc: GeneratedSource},
            loc: GeneratedSource,
            effects: null,
          },
          {
            id: makeInstructionId(5),
            lvalue: makeCompilerPlace(t3),
            value: {
              kind: 'StoreLocal',
              lvalue: {
                kind: InstructionKind.Reassign,
                place: makeCompilerPlace(xId),
              },
              value: makeCompilerPlace(t2),
              type: null,
              loc: GeneratedSource,
            },
            loc: GeneratedSource,
            effects: null,
          },
        ],
        terminal: {
          kind: 'goto',
          block: b3,
          variant: 0,
          id: makeInstructionId(6),
          loc: GeneratedSource,
        },
        preds: new Set([b0]),
        phis: new Set(),
      },
    ],
    [
      b2,
      {
        kind: 'block',
        id: b2,
        instructions: [
          {
            id: makeInstructionId(7),
            lvalue: makeCompilerPlace(t4),
            value: {
              kind: 'Primitive',
              value: sameBranchValue ? 1 : 2,
              loc: GeneratedSource,
            },
            loc: GeneratedSource,
            effects: null,
          },
          {
            id: makeInstructionId(8),
            lvalue: makeCompilerPlace(t5),
            value: {
              kind: 'StoreLocal',
              lvalue: {
                kind: InstructionKind.Reassign,
                place: makeCompilerPlace(xId),
              },
              value: makeCompilerPlace(t4),
              type: null,
              loc: GeneratedSource,
            },
            loc: GeneratedSource,
            effects: null,
          },
        ],
        terminal: {
          kind: 'goto',
          block: b3,
          variant: 0,
          id: makeInstructionId(9),
          loc: GeneratedSource,
        },
        preds: new Set([b0]),
        phis: new Set(),
      },
    ],
    [
      b3,
      {
        kind: 'block',
        id: b3,
        instructions: [
          {
            id: makeInstructionId(10),
            lvalue: makeCompilerPlace(t6),
            value: {
              kind: 'LoadLocal',
              place: makeCompilerPlace(xId),
              loc: GeneratedSource,
            },
            loc: GeneratedSource,
            effects: null,
          },
        ],
        terminal: {
          kind: 'return',
          value: makeCompilerPlace(t6),
          returnVariant: 'Explicit',
          id: makeInstructionId(11),
          loc: GeneratedSource,
          effects: null,
        },
        preds: new Set([b1, b2]),
        phis: new Set(),
      },
    ],
  ]);

  return {
    env,
    id: 'DiamondComp',
    fnType: 'Component',
    params: [makeCompilerPlace(condId)],
    returns: makeCompilerPlace(retId),
    context: [],
    body: {entry: b0, blocks},
    generator: false,
    async: false,
    directives: [],
    aliasingEffects: null,
    loc: GeneratedSource,
  };
}

/**
 * Builds a real mutating/aliasing Component HIR (`const obj = {}; obj.x = props; return obj`)
 * for verifying Type/Aliasing/MutationRange/ReactiveScope inference passes.
 */
export function buildMutatingComponentHIR(withSecondObject: boolean): CompilerHIRFunction {
  const env = createCompilerEnv('Component');
  const propsId = makeCompilerId(env, 'props');
  const objTmp = makeCompilerId(env, null);
  const storeTmp = makeCompilerId(env, null);
  const retId = makeCompilerId(env, null);
  const b0 = env.nextBlockId;

  const instructions: CompilerBasicBlock['instructions'] = [
    {
      id: makeInstructionId(1),
      lvalue: makeCompilerPlace(objTmp),
      value: {kind: 'ObjectExpression', properties: [], loc: GeneratedSource},
      loc: GeneratedSource,
      effects: null,
    },
    {
      id: makeInstructionId(2),
      lvalue: makeCompilerPlace(storeTmp),
      value: {
        kind: 'PropertyStore',
        object: makeCompilerPlace(objTmp),
        property: 'x',
        value: makeCompilerPlace(propsId),
        loc: GeneratedSource,
      },
      loc: GeneratedSource,
      effects: null,
    },
  ];

  let returnPlace = makeCompilerPlace(objTmp);
  let termId = 3;

  if (withSecondObject) {
    const arrTmp = makeCompilerId(env, null);
    const wrapTmp = makeCompilerId(env, null);
    instructions.push(
      {
        id: makeInstructionId(3),
        lvalue: makeCompilerPlace(arrTmp),
        value: {
          kind: 'ArrayExpression',
          elements: [makeCompilerPlace(objTmp)],
          loc: GeneratedSource,
        },
        loc: GeneratedSource,
        effects: null,
      },
      {
        id: makeInstructionId(4),
        lvalue: makeCompilerPlace(wrapTmp),
        value: {
          kind: 'PropertyStore',
          object: makeCompilerPlace(arrTmp),
          property: 'tag',
          value: makeCompilerPlace(propsId),
          loc: GeneratedSource,
        },
        loc: GeneratedSource,
        effects: null,
      },
    );
    returnPlace = makeCompilerPlace(arrTmp);
    termId = 5;
  }

  const blocks = new Map<number, CompilerBasicBlock>([
    [
      b0,
      {
        kind: 'block',
        id: b0,
        instructions,
        terminal: {
          kind: 'return',
          value: returnPlace,
          returnVariant: 'Explicit',
          id: makeInstructionId(termId),
          loc: GeneratedSource,
          effects: null,
        },
        preds: new Set(),
        phis: new Set(),
      },
    ],
  ]);

  return {
    env,
    id: 'MutatingComp',
    fnType: 'Component',
    params: [makeCompilerPlace(propsId)],
    returns: makeCompilerPlace(retId),
    context: [],
    body: {entry: b0, blocks},
    generator: false,
    async: false,
    directives: [],
    aliasingEffects: null,
    loc: GeneratedSource,
  };
}
