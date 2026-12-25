---------------------------- MODULE FocusProofs -----------------------------
EXTENDS Focus, TLAPS

ASSUME ConstantTypes == Count \in Nat

Inv == TypeOK /\ IsOnThePage

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Inv, TypeOK, IsOnThePage
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE ConstantTypes DEF Inv, TypeOK, IsOnThePage
  <2>1. ASSUME NEW list \in Orders, Render(list) PROVE Inv'
    BY <2>1 DEF Render
  <2>2. ASSUME NEW input \in Inputs, NEW at \in 0..2, Enter(input, at) PROVE Inv'
    BY <2>2 DEF Enter
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars
  <2> QED BY <2>1, <2>2, <2>3 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Keeps == Spec => KeepsTheFocus
<1>1. Inv /\ [Next]_vars
          => [(focus \in Range(order') /\ told' = 0) => focus' = focus]_vars
  <2> SUFFICES ASSUME Inv, [Next]_vars, focus \in Range(order'), told' = 0
               PROVE focus' = focus
    OBVIOUS
  <2>1. ASSUME NEW list \in Orders, Render(list) PROVE focus' = focus
    BY <2>1 DEF Render
  <2>2. ASSUME NEW input \in Inputs, NEW at \in 0..2, Enter(input, at) PROVE focus' = focus
    BY <2>2 DEF Enter, Inv, TypeOK
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars
  <2> QED BY <2>1, <2>2, <2>3 DEF Next
<1> QED BY <1>1, Safety, PTL DEF Spec, KeepsTheFocus
=============================================================================
