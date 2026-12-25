------------------------- MODULE RootScheduleProofs -------------------------
EXTENDS RootSchedule, TLAPS

Inv == TypeOK /\ NoneIsForgotten /\ NeverAhead

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, NoneIsForgotten, NeverAhead, HasWork
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW urgent \in SUBSET Root, NEW later \in SUBSET Root, Event(urgent, later)
        PROVE  Inv'
    BY <2>1 DEF Event, Inv, TypeOK, NoneIsForgotten, NeverAhead
  <2>2. CASE Task
    BY <2>2 DEF Task, Inv, TypeOK, NoneIsForgotten, NeverAhead
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars, Inv, TypeOK, NoneIsForgotten, NeverAhead, HasWork
  <2> QED BY <2>1, <2>2, <2>3 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
