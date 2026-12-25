-------------------------- MODULE SingletonProofs ---------------------------
EXTENDS Singleton, TLAPS

ASSUME ConstantTypes == Count \in Nat /\ Limit \in Nat

Inv == TypeOK /\ ShowsClass /\ NothingAfterUnmount

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes DEF Inv, TypeOK, ShowsClass, NothingAfterUnmount, Classes
<1>1. Init => Inv
  BY DEF Init
<1>2. Inv /\ [Next]_vars => Inv'
  BY DEF Next, Step, Mount, Render, Unmount, Script, vars
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Keeps == Spec => KeepsTheWidget /\ KeepsForeign
<1>1. [Next]_vars => [hasWidget => hasWidget']_vars
  BY DEF Next, Mount, Render, Unmount, Script
<1>2. [Next]_vars => [isForeign /\ ~isForeign' => ~isMounted /\ isMounted']_vars
  BY DEF Next, Mount, Render, Unmount, Script
<1> QED BY <1>1, <1>2, PTL DEF Spec, KeepsTheWidget, KeepsForeign
=============================================================================
