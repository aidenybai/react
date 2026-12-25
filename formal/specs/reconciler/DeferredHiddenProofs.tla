------------------------ MODULE DeferredHiddenProofs ------------------------
EXTENDS DeferredHidden, TLAPS

Inv == TypeOK /\ OpenShowsSomething /\ OnlyValuesHaveOne

LEMMA Step ==
  Inv /\ [Next]_vars => Inv' /\ (Keeps /\ open' => body' = "value" /\ value' >= value)
<1> SUFFICES ASSUME Inv, [Next]_vars
             PROVE Inv' /\ (Keeps /\ open' => body' = "value" /\ value' >= value)
  OBVIOUS
<1> USE ConstantType DEF Inv, TypeOK, OpenShowsSomething, OnlyValuesHaveOne, Keeps
<1>1. CASE Next
  BY <1>1 DEF Next, Work
<1>2. CASE UNCHANGED vars
  BY <1>2 DEF vars
<1> QED BY <1>1, <1>2

THEOREM Safety == Spec => []Inv /\ GetsNewer
<1>1. Init => Inv
  BY ConstantType DEF Init, Inv, TypeOK, OpenShowsSomething, OnlyValuesHaveOne
<1> QED BY <1>1, Step, PTL DEF Spec, GetsNewer
=============================================================================
