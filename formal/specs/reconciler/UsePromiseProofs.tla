-------------------------- MODULE UsePromiseProofs --------------------------
EXTENDS UsePromise, TLAPS

Inv == TypeOK /\ ShowsTheResult /\ MarkedNeverSuspends /\ OnlyErrorsAreReported

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE DEF Inv, TypeOK, ShowsTheResult, MarkedNeverSuspends, OnlyErrorsAreReported
<1>1. ASSUME NEW p \in Page, Ask(p) PROVE Inv'
  <2>1. CASE UNCHANGED <<page, body, reported>>
    BY <1>1, <2>1 DEF Ask
  <2>2. CASE ~UNCHANGED <<page, body, reported>>
    <3>1. page' \in asked' /\ page' \in Page /\ result[page'] \in {"none", "value", "error"}
      BY <1>1, <2>2 DEF Ask, Work
    <3> QED BY <1>1, <2>2, <3>1 DEF Ask, Work
  <2> QED BY <2>1, <2>2
<1>2. ASSUME NEW p \in Page, NEW value \in {"value", "error"}, Settle(p, value) PROVE Inv'
  BY <1>2 DEF Settle
<1>3. CASE UNCHANGED <<asked, result>> /\ Work
  <2>1. CASE UNCHANGED <<page, body, reported>>
    BY <1>3, <2>1
  <2>2. CASE ~UNCHANGED <<page, body, reported>>
    <3>1. page' \in asked' /\ page' \in Page /\ result[page'] \in {"none", "value", "error"}
      BY <1>3, <2>2 DEF Work
    <3> QED BY <1>3, <2>2, <3>1 DEF Work
  <2> QED BY <2>1, <2>2
<1>4. CASE UNCHANGED vars
  BY <1>4 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY Constants DEF Init, Inv, TypeOK, ShowsTheResult, MarkedNeverSuspends, OnlyErrorsAreReported
<1> QED BY <1>1, Step, PTL DEF Spec
=============================================================================
