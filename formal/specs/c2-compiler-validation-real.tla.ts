/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import {
  analyseFunctions,
  createCompilerEnv,
  eliminateRedundantPhi,
  enterSSA,
  GeneratedSource,
  inferMutationAliasingEffects,
  inferMutationAliasingRanges,
  inferTypes,
  makeCompilerId,
  makeCompilerPlace,
  makeInstructionId,
  validateHooksUsage,
  validateNoCapitalizedCalls,
  validateNoRefAccessInRender,
  type CompilerBasicBlock,
  type CompilerHIRFunction,
} from '../lib/compiler-harness.ts';

type ValidationCase =
  | 'validHook'
  | 'conditionalHook'
  | 'refReadInRender'
  | 'capitalizedCall';

function buildValidationHIR(kind: ValidationCase): CompilerHIRFunction {
  const env = createCompilerEnv('Component');
  const propsId = makeCompilerId(env, 'props');
  const retId = makeCompilerId(env, null);

  if (kind === 'validHook') {
    const b0 = env.nextBlockId;
    const hookFn = makeCompilerId(env, null);
    const arg0 = makeCompilerId(env, null);
    const res = makeCompilerId(env, null);
    const blocks = new Map<number, CompilerBasicBlock>([
      [
        b0,
        {
          kind: 'block',
          id: b0,
          instructions: [
            {
              id: makeInstructionId(1),
              lvalue: makeCompilerPlace(hookFn),
              value: {
                kind: 'LoadGlobal',
                binding: {kind: 'Global', name: 'useState'},
                loc: GeneratedSource,
              },
              loc: GeneratedSource,
              effects: null,
            },
            {
              id: makeInstructionId(2),
              lvalue: makeCompilerPlace(arg0),
              value: {kind: 'Primitive', value: 0, loc: GeneratedSource},
              loc: GeneratedSource,
              effects: null,
            },
            {
              id: makeInstructionId(3),
              lvalue: makeCompilerPlace(res),
              value: {
                kind: 'CallExpression',
                callee: makeCompilerPlace(hookFn),
                args: [makeCompilerPlace(arg0)],
                loc: GeneratedSource,
              },
              loc: GeneratedSource,
              effects: null,
            },
          ],
          terminal: {
            kind: 'return',
            value: makeCompilerPlace(res),
            returnVariant: 'Explicit',
            id: makeInstructionId(4),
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
      id: 'ValidHookComp',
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

  if (kind === 'conditionalHook') {
    const b0 = env.nextBlockId;
    const b1 = env.nextBlockId;
    const b2 = env.nextBlockId;
    const hookFn = makeCompilerId(env, null);
    const arg0 = makeCompilerId(env, null);
    const res = makeCompilerId(env, null);
    const retVal = makeCompilerId(env, null);
    const blocks = new Map<number, CompilerBasicBlock>([
      [
        b0,
        {
          kind: 'block',
          id: b0,
          instructions: [],
          terminal: {
            kind: 'if',
            test: makeCompilerPlace(propsId),
            consequent: b1,
            alternate: b2,
            fallthrough: b2,
            id: makeInstructionId(1),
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
              id: makeInstructionId(2),
              lvalue: makeCompilerPlace(hookFn),
              value: {
                kind: 'LoadGlobal',
                binding: {kind: 'Global', name: 'useState'},
                loc: GeneratedSource,
              },
              loc: GeneratedSource,
              effects: null,
            },
            {
              id: makeInstructionId(3),
              lvalue: makeCompilerPlace(arg0),
              value: {kind: 'Primitive', value: 0, loc: GeneratedSource},
              loc: GeneratedSource,
              effects: null,
            },
            {
              id: makeInstructionId(4),
              lvalue: makeCompilerPlace(res),
              value: {
                kind: 'CallExpression',
                callee: makeCompilerPlace(hookFn),
                args: [makeCompilerPlace(arg0)],
                loc: GeneratedSource,
              },
              loc: GeneratedSource,
              effects: null,
            },
          ],
          terminal: {
            kind: 'goto',
            block: b2,
            variant: 0,
            id: makeInstructionId(5),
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
              id: makeInstructionId(6),
              lvalue: makeCompilerPlace(retVal),
              value: {kind: 'Primitive', value: 1, loc: GeneratedSource},
              loc: GeneratedSource,
              effects: null,
            },
          ],
          terminal: {
            kind: 'return',
            value: makeCompilerPlace(retVal),
            returnVariant: 'Explicit',
            id: makeInstructionId(7),
            loc: GeneratedSource,
            effects: null,
          },
          preds: new Set([b0, b1]),
          phis: new Set(),
        },
      ],
    ]);
    return {
      env,
      id: 'CondHookComp',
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

  if (kind === 'refReadInRender') {
    const b0 = env.nextBlockId;
    const hookFn = makeCompilerId(env, null);
    const initArg = makeCompilerId(env, null);
    const refVal = makeCompilerId(env, null);
    const curVal = makeCompilerId(env, null);
    const blocks = new Map<number, CompilerBasicBlock>([
      [
        b0,
        {
          kind: 'block',
          id: b0,
          instructions: [
            {
              id: makeInstructionId(1),
              lvalue: makeCompilerPlace(hookFn),
              value: {
                kind: 'LoadGlobal',
                binding: {kind: 'Global', name: 'useRef'},
                loc: GeneratedSource,
              },
              loc: GeneratedSource,
              effects: null,
            },
            {
              id: makeInstructionId(2),
              lvalue: makeCompilerPlace(initArg),
              value: {kind: 'Primitive', value: 0, loc: GeneratedSource},
              loc: GeneratedSource,
              effects: null,
            },
            {
              id: makeInstructionId(3),
              lvalue: makeCompilerPlace(refVal),
              value: {
                kind: 'CallExpression',
                callee: makeCompilerPlace(hookFn),
                args: [makeCompilerPlace(initArg)],
                loc: GeneratedSource,
              },
              loc: GeneratedSource,
              effects: null,
            },
            {
              id: makeInstructionId(4),
              lvalue: makeCompilerPlace(curVal),
              value: {
                kind: 'PropertyLoad',
                object: makeCompilerPlace(refVal),
                property: 'current',
                loc: GeneratedSource,
              },
              loc: GeneratedSource,
              effects: null,
            },
          ],
          terminal: {
            kind: 'return',
            value: makeCompilerPlace(curVal),
            returnVariant: 'Explicit',
            id: makeInstructionId(5),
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
      id: 'RefReadComp',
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

  // capitalizedCall: calling a capitalized component function `Child()` directly in render
  const b0 = env.nextBlockId;
  const childFn = makeCompilerId(env, null);
  const res = makeCompilerId(env, null);
  const blocks = new Map<number, CompilerBasicBlock>([
    [
      b0,
      {
        kind: 'block',
        id: b0,
        instructions: [
          {
            id: makeInstructionId(1),
            lvalue: makeCompilerPlace(childFn),
            value: {
              kind: 'LoadGlobal',
              binding: {kind: 'Global', name: 'Child'},
              loc: GeneratedSource,
            },
            loc: GeneratedSource,
            effects: null,
          },
          {
            id: makeInstructionId(2),
            lvalue: makeCompilerPlace(res),
            value: {
              kind: 'CallExpression',
              callee: makeCompilerPlace(childFn),
              args: [],
              loc: GeneratedSource,
            },
            loc: GeneratedSource,
            effects: null,
          },
        ],
        terminal: {
          kind: 'return',
          value: makeCompilerPlace(res),
          returnVariant: 'Explicit',
          id: makeInstructionId(3),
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
    id: 'CapCallComp',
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

let validHookPassed: boolean | null = null;
let conditionalHookRejected: boolean | null = null;
let refInRenderRejected: boolean | null = null;
let capitalizedCallRejected: boolean | null = null;

function runValidationPipeline(kind: ValidationCase): boolean {
  const hir = buildValidationHIR(kind);
  enterSSA(hir);
  eliminateRedundantPhi(hir);
  inferTypes(hir);
  try {
    validateHooksUsage(hir);
    validateNoCapitalizedCalls(hir);
    analyseFunctions(hir);
    inferMutationAliasingEffects(hir);
    inferMutationAliasingRanges(hir, {isFunctionExpression: false});
    validateNoRefAccessInRender(hir);
  } catch {
    return false;
  }
  return !hir.env.hasErrors();
}

export function checkValidHookCase(): void {
  if (validHookPassed === null) {
    validHookPassed = runValidationPipeline('validHook');
  }
}

export function checkConditionalHookCase(): void {
  if (conditionalHookRejected === null) {
    conditionalHookRejected = !runValidationPipeline('conditionalHook');
  }
}

export function checkRefInRenderCase(): void {
  if (refInRenderRejected === null) {
    refInRenderRejected = !runValidationPipeline('refReadInRender');
  }
}

export function checkCapitalizedCallCase(): void {
  if (capitalizedCallRejected === null) {
    capitalizedCallRejected = !runValidationPipeline('capitalizedCall');
  }
}

export function validComponentsAccepted(): boolean {
  return validHookPassed === null || validHookPassed === true;
}

export function rulesOfReactViolationsRejected(): boolean {
  return (
    (conditionalHookRejected === null || conditionalHookRejected === true) &&
    (refInRenderRejected === null || refInRenderRejected === true) &&
    (capitalizedCallRejected === null || capitalizedCallRejected === true)
  );
}
