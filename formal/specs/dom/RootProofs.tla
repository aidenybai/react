----------------------------- MODULE RootProofs -----------------------------
EXTENDS Root, TLAPS

ASSUME ConstantTypes == Count \in Nat /\ Limit \in Nat

Inv == TypeOK /\ EmptyAfterUnmount

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes DEF Inv, TypeOK, EmptyAfterUnmount, Contents
<1>1. Init => Inv
  BY DEF Init
<1>2. Inv /\ [Next]_vars => Inv'
  BY DEF Next, Call, Render, RenderNow, Unmount, Create, Work, vars
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
