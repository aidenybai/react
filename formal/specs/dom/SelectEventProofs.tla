------------------------- MODULE SelectEventProofs --------------------------
EXTENDS SelectEvent, TLAPS

ASSUME ConstantTypes == Limit \in Nat

Inv == TypeOK /\ IsUpToDate /\ NoneWithoutFocus /\ OnePerStep

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes DEF Inv, TypeOK, IsUpToDate, NoneWithoutFocus, OnePerStep, Ranges
<1>1. Init => Inv
  BY DEF Init
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE ToggleFocus
    BY <2>1 DEF ToggleFocus, Step
  <2>2. CASE Press
    BY <2>2 DEF Press, Step
  <2>3. CASE Release
    BY <2>3 DEF Release, Step, Look
  <2>4. ASSUME NEW next \in Ranges, SelectByKey(next) PROVE Inv'
    BY <2>4 DEF SelectByKey, Step, Look
  <2>5. ASSUME NEW next \in Ranges, Drag(next) PROVE Inv'
    BY <2>5 DEF Drag, Step, Look
  <2>6. CASE UNCHANGED vars
    BY <2>6 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
