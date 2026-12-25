------------------------- MODULE FormActionProofs ---------------------------
EXTENDS FormAction, TLAPS

ASSUME ConstantTypes == Count \in Nat \ {0} /\ Places \in Nat

Inv == TypeOK /\ PendingWhileRunning

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Inv, TypeOK, PendingWhileRunning, IsRunning, Texts
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE ConstantTypes DEF Inv, TypeOK, PendingWhileRunning, IsRunning, Texts
  <2>1. ASSUME NEW value \in Texts, Type(value) PROVE Inv'
    BY <2>1 DEF Type
  <2>2. ASSUME NEW slot \in 1..Places, NEW action \in Actions, Submit(slot, action) PROVE Inv'
    <3>1. <<text, action>> \in Texts \X Actions
      OBVIOUS
    <3> QED BY <2>2, <3>1 DEF Submit
  <2>3. ASSUME NEW slot \in 1..Places, End(slot) PROVE Inv'
    BY <2>3 DEF End
  <2>4. CASE Settle
    BY <2>4 DEF Settle
  <2>5. CASE UNCHANGED vars
    BY <2>5 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Keeps == Spec => KeepsSent
<1>1. Inv /\ [Next]_vars
          => [\A slot \in 1..Places :
                 IsRunning(slot) => running'[slot] \in {running[slot], None}]_vars
  BY DEF Inv, TypeOK, IsRunning, Next, Type, Submit, End, Settle
<1> QED BY <1>1, Safety, PTL DEF Spec, KeepsSent
=============================================================================
