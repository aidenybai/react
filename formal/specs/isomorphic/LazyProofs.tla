----------------------------- MODULE LazyProofs -----------------------------
EXTENDS Lazy, TLAPS

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, Status, Settled, LoadsOnce, AnswersInOrder
<1>2. Inv /\ [Next]_vars => Inv'
  BY DEF Inv, Status, Settled, LoadsOnce, AnswersInOrder, Next, Load, Fail, Render, Settle, vars
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Stays == Spec => StaysSettled
<1>1. [Next]_vars => [(status \in Settled) => (status' = status)]_vars
  BY DEF Next, Load, Fail, Render, Settle, Settled, vars
<1> QED BY <1>1, PTL DEF Spec, StaysSettled
=============================================================================
