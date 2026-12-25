---------------------------- MODULE LanesProofs ----------------------------
EXTENDS Lanes, TLAPS

Inv == TypeOK /\ NothingIsForgotten /\ ReadyComesFirst

LEMMA Consequences == TypeOK => NothingIsForgotten /\ ReadyComesFirst
  BY DEF TypeOK, NothingIsForgotten, ReadyComesFirst, Candidates, Ready, Relevant

THEOREM Safety == Spec => []Inv
<1>1. Init => TypeOK
  BY DEF Init, TypeOK
<1>2. TypeOK /\ [Next]_vars => TypeOK'
  <2> SUFFICES ASSUME TypeOK, [Next]_vars PROVE TypeOK'
    OBVIOUS
  <2> USE IdleLaneType, RetryLaneType DEF TypeOK
  <2>1. ASSUME NEW lane \in Lane, Update(lane) PROVE TypeOK'
    BY <2>1 DEF Update
  <2>2. CASE Render
    <3>1. Candidates \subseteq pending
      BY DEF Candidates, Relevant
    <3> QED BY <2>2, <3>1 DEF Render
  <2>3. ASSUME NEW isWhole \in BOOLEAN, Suspend(isWhole) PROVE TypeOK'
    BY <2>3 DEF Suspend
  <2>4. ASSUME NEW lanes \in SUBSET Lane, Ping(lanes) PROVE TypeOK'
    BY <2>4 DEF Ping
  <2>5. ASSUME NEW hasFallback \in BOOLEAN, NEW isUpdated \in BOOLEAN, Finish(hasFallback, isUpdated)
        PROVE TypeOK'
    BY <2>5 DEF Finish
  <2>6. CASE UNCHANGED vars
    BY <2>6 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6 DEF Next
<1>3. Spec => []TypeOK
  BY <1>1, <1>2, PTL DEF Spec
<1> QED BY <1>3, Consequences, PTL DEF Inv
=============================================================================
