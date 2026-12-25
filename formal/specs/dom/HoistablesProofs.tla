-------------------------- MODULE HoistablesProofs --------------------------
EXTENDS Hoistables, TLAPS

ASSUME ConstantTypes == Owned \in Nat /\ Shared \in Nat /\ Limit \in Nat

Inv == TypeOK /\ EachHasItsTag /\ NoDuplicates /\ IsThereWhenWanted

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes DEF Inv, TypeOK, EachHasItsTag, NoDuplicates, IsThereWhenWanted, Tags
<1>1. Init => Inv
  BY DEF Init, Wants
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW some \in SUBSET Components, Render(some) PROVE Inv'
    BY <2>1 DEF Render, Step, Share
  <2>2. ASSUME NEW thing \in Things, Call(thing) PROVE Inv'
    BY <2>2 DEF Call, Step
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars
  <2> QED BY <2>1, <2>2, <2>3 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
