---------------------------- MODULE PollingProofs ----------------------------
EXTENDS Polling, TLAPS

ASSUME ConstantTypes == Rounds \in Nat /\ Switches \in Nat

Inv == TypeOK /\ Alive

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes DEF Inv, TypeOK, Alive
<1>1. Init => Inv
  BY DEF Init
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE Answer BY <2>1 DEF Answer, Finish
  <2>2. CASE Tick BY <2>2 DEF Tick, Finish
  <2>3. CASE Pause BY <2>3 DEF Pause
  <2>4. CASE Resume BY <2>4 DEF Resume
  <2>5. CASE Abort BY <2>5 DEF Abort
  <2>6. CASE UNCHANGED vars BY <2>6 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Silence == Spec => Quiet
<1>1. [Next]_vars => [state = "aborted" => asked' = asked]_vars
  BY DEF Next, Answer, Tick, Finish, Pause, Resume, Abort, vars
<1> QED BY <1>1, PTL DEF Spec, Quiet
=============================================================================
