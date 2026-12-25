-------------------------- MODULE GestureTwoProofs --------------------------
EXTENDS GestureTwo, TLAPS

Inv == TypeOK /\ OnlyEndedGesturesShow /\ ShowsOnce

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE Constants DEF Inv, TypeOK, OnlyEndedGesturesShow, ShowsOnce
<1>1. ASSUME NEW n \in Name, Start(n) PROVE Inv'
  BY <1>1 DEF Start
<1>2. ASSUME NEW n \in Name, End(n) PROVE Inv'
  BY <1>2 DEF End
<1>3. ASSUME NEW n \in Name, Commit(n) PROVE Inv'
  BY <1>3 DEF Commit
<1>4. CASE Revert
  BY <1>4 DEF Revert
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY Constants DEF Init, Inv, TypeOK, OnlyEndedGesturesShow, ShowsOnce
<1> QED BY <1>1, Step, PTL DEF Spec
=============================================================================
