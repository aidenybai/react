---------------------------- MODULE StoreProofs ----------------------------
EXTENDS Store, TLAPS

Inv == TypeOK /\ NeverTears /\ CatchesUp

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, NeverTears, CatchesUp
<1>2. Inv /\ [Next]_vars => Inv'
  BY DEF Inv, TypeOK, NeverTears, CatchesUp, IsBehind, Next, Change, Wait, Commit, vars
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
