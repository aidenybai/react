---------------------- MODULE ViewTransitionWaitProofs ----------------------
EXTENDS ViewTransitionWait, TLAPS

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, NothingFlickers, WaitsForAReason, Phases, IsHeldUp
<1>2. Inv /\ [Next]_vars => Inv'
  BY DEF Inv, TypeOK, NothingFlickers, WaitsForAReason, Phases, IsHeldUp,
     Next, vars, Ask, Change, Load, Expire, Finish, Urge
<1>3. QED
  BY <1>1, <1>2, PTL DEF Spec
=============================================================================
