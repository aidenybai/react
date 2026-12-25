------------------------- MODULE UncontrolledProofs -------------------------
EXTENDS Uncontrolled, TLAPS

ASSUME ConstantTypes == Count \in Nat \ {0}

Inv == TypeOK

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Values, Inv, TypeOK
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE ConstantTypes DEF Values, Inv, TypeOK
  <2>1. ASSUME NEW value \in Values, Edit(value) PROVE Inv'
    BY <2>1 DEF Edit
  <2>2. ASSUME NEW value \in Values, Render(value) PROVE Inv'
    BY <2>2 DEF Render
  <2>3. ASSUME NEW value \in Values, Replace(value) PROVE Inv'
    BY <2>3 DEF Replace
  <2>4. CASE Reset
    BY <2>4 DEF Reset
  <2>5. CASE UNCHANGED vars
    BY <2>5 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Keeps == Spec => RendersKeepEdits
<1>1. [Next]_vars => [\A value \in Values : Render(value) => shown' = shown]_vars
  BY DEF Render
<1> QED BY <1>1, PTL DEF Spec, RendersKeepEdits

THEOREM Tells == Spec => TellsEachEdit
<1>1. [Next]_vars => [told' = 1 <=> \E value \in Values : Edit(value)]_vars
  BY DEF Next, Edit, Render, Replace, Reset
<1> QED BY <1>1, PTL DEF Spec, TellsEachEdit
=============================================================================
