------------------------ MODULE HydrationLanesProofs ------------------------
EXTENDS HydrationLanes, TLAPS

ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ ServerContentIsOld /\ FallbackIsUrgent /\ ClientNeedsCode /\ WaitsForCode

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE LimitType DEF Inv, TypeOK, ServerContentIsOld, FallbackIsUrgent, ClientNeedsCode, WaitsForCode
<1>1. ASSUME NEW isUrgent \in BOOLEAN, Update(isUrgent) PROVE Inv'
  BY <1>1 DEF Update, Work
<1>2. CASE Load
  BY <1>2 DEF Load, Work
<1>3. CASE UNCHANGED <<updates, urgent, loaded>> /\ Work
  BY <1>3 DEF Work
<1>4. CASE UNCHANGED vars
  BY <1>4 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, ServerContentIsOld, FallbackIsUrgent, ClientNeedsCode, WaitsForCode
<1> QED BY <1>1, Step, PTL DEF Spec
=============================================================================
