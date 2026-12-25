--------------------------- MODULE SuspenseProofs ---------------------------
EXTENDS Suspense, TLAPS

Inv == TypeOK /\ OnlyShowsData /\ NeverTears

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, OnlyShowsData, NeverTears
<1>2. Inv /\ [Next]_vars => Inv'
  BY DEF Inv, TypeOK, OnlyShowsData, NeverTears, Next, GoUrgently, GoLater, Load, Commit, vars
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Transitions == Spec => TransitionsHideNothing
<1>1. [Next]_vars => [~hidden /\ hidden' => base' = wanted' /\ loaded' = loaded]_vars
  BY DEF Next, GoUrgently, GoLater, Load, Commit, vars
<1> QED BY <1>1, PTL DEF Spec, TransitionsHideNothing
=============================================================================
