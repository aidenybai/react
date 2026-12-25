----------------------------- MODULE ListProofs -----------------------------
(* The order holds for lists of any length. *)
EXTENDS List, TLAPS

Inv == TypeOK /\ ShowsWhatIsReady /\ InOrder /\ Together

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, ShowsWhatIsReady, InOrder, Together
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv
  <2>1. CASE Next
    <3>1. TypeOK' /\ order' \in Orders
      BY <2>1 DEF Next, TypeOK
    <3>2. ASSUME NEW row \in Row, shown'[row]
          PROVE  ready'[row] /\ (order' = "together" => \A other \in Row : ready'[other])
      <4>1. Allowed(order', ready', row)
        BY <2>1, <3>2 DEF Next
      <4>2. row \in 1..row /\ order' \in {"forwards", "together", "independent"}
        BY <3>1, CountType DEF Row, Orders
      <4> QED BY <4>1, <4>2 DEF Allowed
    <3>3. InOrder'
      BY <2>1, <3>1 DEF Next, InOrder
    <3> QED BY <3>1, <3>2, <3>3 DEF ShowsWhatIsReady, Together
  <2>2. CASE UNCHANGED vars
    BY <2>2 DEF vars, TypeOK, ShowsWhatIsReady, InOrder, Together
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Keeps == Spec => NeverTakesBack
<1>1. [Next]_vars => [\A row \in Row : shown[row] => shown'[row]]_vars
  BY DEF Next, vars
<1> QED BY <1>1, PTL DEF Spec, NeverTakesBack
=============================================================================
