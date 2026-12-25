------------------------- MODULE BeforeInputProofs --------------------------
EXTENDS BeforeInput, TLAPS

ASSUME ConstantTypes == Count \in Nat /\ Limit \in Nat

Inv == TypeOK /\ TellsEachText /\ IsPaired

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes DEF Inv, TypeOK, TellsEachText, IsPaired
<1>1. Init => Inv
  BY DEF Init
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW text \in Texts, Insert(text) PROVE Inv'
    BY <2>1 DEF Insert, Step
  <2>2. ASSUME NEW text \in Texts, EndComposition(text) PROVE Inv'
    BY <2>2 DEF EndComposition, Step
  <2>3. CASE PressOther
    BY <2>3 DEF PressOther, Step
  <2>4. CASE StartComposition
    BY <2>4 DEF StartComposition, Step
  <2>5. CASE UNCHANGED vars
    BY <2>5 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
