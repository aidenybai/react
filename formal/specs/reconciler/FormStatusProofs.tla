-------------------------- MODULE FormStatusProofs --------------------------
EXTENDS FormStatus, TLAPS

Inv == TypeOK /\ PendingShowsTheLast /\ OnlyFailuresShow

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE ConstantType DEF Inv, TypeOK, PendingShowsTheLast, OnlyFailuresShow
<1>1. CASE Submit
  BY <1>1 DEF Submit
<1>2. CASE Answer
  BY <1>2 DEF Answer
<1>3. CASE Commit
  BY <1>3 DEF Commit
<1>4. CASE UNCHANGED vars
  BY <1>4 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY ConstantType DEF Init, Inv, TypeOK, PendingShowsTheLast, OnlyFailuresShow
<1> QED BY <1>1, Step, PTL DEF Spec
=============================================================================
