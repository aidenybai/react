--------------------------- MODULE HandlesProofs ----------------------------
EXTENDS Handles, TLAPS

Inv == TypeOK /\ InStep

LEMMA Step == Inv /\ [Next]_vars => Inv' /\ (visible /\ visible' => handle' >= handle)
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv' /\ (visible /\ visible' => handle' >= handle)
  OBVIOUS
<1> USE ConstantType DEF Inv, TypeOK, InStep
<1>1. CASE Next
  BY <1>1 DEF Next, Commit
<1>2. CASE UNCHANGED vars
  BY <1>2 DEF vars
<1> QED BY <1>1, <1>2

THEOREM Safety == Spec => []Inv /\ NeverGoesBack
<1>1. Init => Inv
  BY ConstantType DEF Init, Inv, TypeOK, InStep
<1> QED BY <1>1, Step, PTL DEF Spec, NeverGoesBack
=============================================================================
