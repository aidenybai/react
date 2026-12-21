/**
 * Layer 4 Real-React Spec — Direct Formalization of `packages/react-reconciler/src/ReactFiberCommitWork.js`
 * and `ReactFiberCommitEffects.js`
 *
 * Exercises React's actual commit phases across mount -> update -> unmount -> remount:
 *   - Strict phase ordering (`useInsertionEffect` -> `useLayoutEffect` + `ref` -> `useEffect`)
 *   - Destroy-before-create ordering on updates & ref detach-before-attach
 *   - Unmount cleanup completeness and 1:1 Host DOM <-> committed Fiber tree consistency
 */

import { checkRealReconcilerSoundness } from "../lib/fiber-invariants.ts";
import {
  flushAllAndClear,
  mountFormalApp,
  React,
  runSyncUpdate,
} from "../lib/reconciler-harness.ts";
import type { HostContainer, HostElement, RealFiberRoot, StateSetter } from "../lib/types.ts";

const MAX_COMMIT_OPS = 3;

let setShowFn: StateSetter<boolean> | null = null;
let setVerFn: StateSetter<number> | null = null;

let activeInsertion: number = 0;
let activeLayout: number = 0;
let activePassive: number = 0;
let attachedRefNode: HostElement | null = null;

let orderViolated: boolean = false;
let destroyBeforeCreateViolated: boolean = false;
let refOrderViolated: boolean = false;

let expectedMounted: boolean = true;
let expectedVersion: number = 1;
let opCount: number = 0;
let passiveFlushed: boolean = true;

function EffectfulChild(props: { version: number }): unknown {
  const v = props.version;

  React.useInsertionEffect(() => {
    if (activeInsertion !== 0) {
      destroyBeforeCreateViolated = true;
    }
    if (activeLayout === v || activePassive === v) {
      orderViolated = true;
    }
    activeInsertion = v;
    return () => {
      activeInsertion = 0;
    };
  }, [v]);

  React.useLayoutEffect(() => {
    if (activeLayout !== 0) {
      destroyBeforeCreateViolated = true;
    }
    if (activeInsertion !== v || activePassive === v) {
      orderViolated = true;
    }
    activeLayout = v;
    return () => {
      activeLayout = 0;
    };
  }, [v]);

  React.useEffect(() => {
    if (activePassive !== 0) {
      destroyBeforeCreateViolated = true;
    }
    if (activeLayout !== v) {
      orderViolated = true;
    }
    activePassive = v;
    return () => {
      activePassive = 0;
    };
  }, [v]);

  return React.createElement("div", {
    value: v,
    ref: (node: HostElement | null) => {
      if (node !== null) {
        if (attachedRefNode !== null && attachedRefNode !== node) {
          refOrderViolated = true;
        }
        attachedRefNode = node;
      } else {
        attachedRefNode = null;
      }
    },
  });
}

function CommitApp(): unknown {
  const [show, setShow] = React.useState(true);
  const [version, setVersion] = React.useState(1);
  setShowFn = setShow;
  setVerFn = setVersion;
  return show ? React.createElement(EffectfulChild, { version }) : null;
}

const mounted = mountFormalApp(React.createElement(CommitApp, null), true);
let container: HostContainer = mounted.container;
let root: RealFiberRoot = mounted.root;

export function commitUpdate(): void {
  if (opCount >= MAX_COMMIT_OPS || !expectedMounted || setVerFn === null) {
    return;
  }
  const setVer = setVerFn;
  opCount += 1;
  expectedVersion += 1;
  passiveFlushed = false;
  runSyncUpdate(() => setVer(expectedVersion));
}

export function commitUnmount(): void {
  if (opCount >= MAX_COMMIT_OPS || !expectedMounted || setShowFn === null) {
    return;
  }
  const setShow = setShowFn;
  opCount += 1;
  expectedMounted = false;
  passiveFlushed = false;
  runSyncUpdate(() => setShow(false));
}

export function commitRemount(): void {
  if (opCount >= MAX_COMMIT_OPS || expectedMounted || setShowFn === null || setVerFn === null) {
    return;
  }
  const setShow = setShowFn;
  const setVer = setVerFn;
  opCount += 1;
  expectedMounted = true;
  expectedVersion += 1;
  passiveFlushed = false;
  runSyncUpdate(() => {
    setShow(true);
    setVer(expectedVersion);
  });
}

export function flushPassive(): void {
  if (passiveFlushed) {
    return;
  }
  flushAllAndClear();
  passiveFlushed = true;
}

// --- Invariants ---

export function strictPhaseAndDestroyBeforeCreateOrder(): boolean {
  return !orderViolated && !destroyBeforeCreateViolated && !refOrderViolated;
}

export function hostDomAndRefConsistent(): boolean {
  if (!expectedMounted) {
    return container.children.length === 0 && attachedRefNode === null;
  }
  return (
    container.children.length === 1 &&
    container.children[0].value === expectedVersion &&
    attachedRefNode === container.children[0]
  );
}

export function effectsSyncedAndCleanedUpOnUnmount(): boolean {
  if (expectedMounted) {
    if (activeInsertion !== expectedVersion || activeLayout !== expectedVersion) {
      return false;
    }
    return !passiveFlushed || activePassive === expectedVersion;
  }
  if (activeInsertion !== 0 || activeLayout !== 0 || attachedRefNode !== null) {
    return false;
  }
  return !passiveFlushed || activePassive === 0;
}

export function realFiberTreeSound(): boolean {
  return checkRealReconcilerSoundness(container, root);
}
