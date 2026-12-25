-------------------------- MODULE HeldCommitProofs --------------------------
EXTENDS HeldCommit, TLAPS

Inv == TypeOK /\ WaitsForTheImage

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, WaitsForTheImage
<1>2. Inv /\ [Next]_vars => Inv'
  BY DEF Inv, TypeOK, WaitsForTheImage, Next, GoUrgently, GoLater, Load, Work, vars
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Keeps == Spec => KeepsTheImage
<1>1. Inv /\ [Next]_vars
        => [shown' \notin loaded' /\ shown \in loaded => shown' = urgent' /\ urgent' = wanted']_vars
  BY DEF Inv, TypeOK, WaitsForTheImage, Next, GoUrgently, GoLater, Load, Work, vars
<1> QED BY <1>1, Safety, PTL DEF Spec, KeepsTheImage
=============================================================================
