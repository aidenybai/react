------------------------- MODULE AsyncActionProofs -------------------------
EXTENDS AsyncAction, TLAPS

ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ ShowsThatItRuns /\ NoResultIsMissing

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, ShowsThatItRuns, NoResultIsMissing
<1>2. Inv /\ [Next]_vars => Inv'
  BY LimitType DEF Inv, TypeOK, ShowsThatItRuns, NoResultIsMissing, Next, Start, Respond, Commit, vars
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
