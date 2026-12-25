----------------------- MODULE SuspendedCommitsProofs -----------------------
EXTENDS SuspendedCommits, TLAPS

ASSUME LimitNat == Limit \in Nat

Inv == TypeOK /\ ShowsComplete

LEMMA Step == Inv /\ [Next]_vars => Inv' /\ [shown' >= shown]_vars
<1> USE LimitNat
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv' /\ [shown' >= shown]_vars
  OBVIOUS
<1>1. CASE Update
  BY <1>1 DEF Update, Inv, TypeOK, ShowsComplete
<1>2. ASSUME NEW v \in 1..Limit, Load(v) PROVE Inv' /\ [shown' >= shown]_vars
  BY <1>2 DEF Load, Inv, TypeOK, ShowsComplete
<1>3. ASSUME NEW v \in 1..Limit, Show(v) PROVE Inv' /\ [shown' >= shown]_vars
  BY <1>3 DEF Show, Inv, TypeOK, ShowsComplete
<1>4. CASE UNCHANGED vars
  BY <1>4 DEF vars, Inv, TypeOK, ShowsComplete
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY LimitNat DEF Init, Inv, TypeOK, ShowsComplete
<1> QED BY <1>1, Step, PTL DEF Spec

THEOREM Forward == Spec => GoesForward
  BY Safety, Step, PTL DEF Spec, GoesForward
=============================================================================
