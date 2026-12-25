-------------------------- MODULE IndicatorProofs ---------------------------
EXTENDS Indicator, TLAPS

Inv == TypeOK /\ SilentWorkShows /\ StopsWithTheWork

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE ConstantType DEF Inv, TypeOK, SilentWorkShows, StopsWithTheWork, Working, Indicate
<1>1. CASE Update
  BY <1>1 DEF Update
<1>2. CASE Act
  BY <1>2 DEF Act
<1>3. CASE Finish
  BY <1>3 DEF Finish
<1>4. CASE Work
  BY <1>4 DEF Work
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY ConstantType DEF Init, Inv, TypeOK, SilentWorkShows, StopsWithTheWork
<1> QED BY <1>1, Step, PTL DEF Spec
=============================================================================
