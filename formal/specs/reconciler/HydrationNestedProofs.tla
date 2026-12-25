----------------------- MODULE HydrationNestedProofs ------------------------
EXTENDS HydrationNested, TLAPS

Inv ==
    /\ TypeOK /\ FromOutsideToInside /\ ServerContentIsOld
    /\ ClientNeedsCode /\ FallbackIsUrgent

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE ConstantType DEF Inv, TypeOK, FromOutsideToInside, ServerContentIsOld,
      ClientNeedsCode, FallbackIsUrgent, Part, State
<1>1. CASE Next /\ UNCHANGED <<shown, content>>
  BY <1>1 DEF Next
<1>2. CASE Next /\ ~UNCHANGED <<shown, content>>
  <2>1. /\ shown' \in shown..updates' /\ content' \in [Part -> State]
        /\ Allowed(shown', content')
    BY <1>2 DEF Next, Work
  <2>2. /\ updates' \in 0..Limit /\ shown' \in 0..updates'
        /\ urgent' \in BOOLEAN /\ loaded' \in SUBSET Part
    BY <1>2, <2>1 DEF Next
  <2> QED BY <2>1, <2>2 DEF Allowed
<1>3. CASE UNCHANGED vars
  BY <1>3 DEF vars
<1> QED BY <1>1, <1>2, <1>3

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY ConstantType DEF Init, Inv, TypeOK, FromOutsideToInside, ServerContentIsOld,
     ClientNeedsCode, FallbackIsUrgent, Part, State
<1> QED BY <1>1, Step, PTL DEF Spec
=============================================================================
