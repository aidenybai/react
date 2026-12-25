------------------------ MODULE SuspenseRevealProofs ------------------------
(* For any number of updates. *)
EXTENDS SuspenseReveal, TLAPS

ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ NeverShowsWithoutData /\ HidesForUrgentUpdates

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY LimitType DEF Init, Inv, TypeOK, NeverShowsWithoutData, HidesForUrgentUpdates
<1>2. Inv /\ [Next]_vars => Inv'
  BY LimitType DEF Inv, TypeOK, NeverShowsWithoutData, HidesForUrgentUpdates, Next, vars,
     Update, Load, Commit
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Hiding == Spec => NeverHidesForATransition
<1>1. Inv /\ [Next]_vars => [isHidden' /\ ~isHidden => version < urgent]_vars
  BY LimitType DEF Inv, TypeOK, Next, vars, Update, Load, Commit
<1> QED BY <1>1, Safety, PTL DEF Spec, NeverHidesForATransition
=============================================================================
