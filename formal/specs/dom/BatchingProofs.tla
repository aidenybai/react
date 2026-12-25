--------------------------- MODULE BatchingProofs ---------------------------
EXTENDS Batching, TLAPS

ASSUME ConstantTypes == Limit \in Nat

Inv == TypeOK /\ ShowsNoMore /\ IsBatched

THEOREM Step == Inv /\ [Next]_vars => Inv' /\ shown <= shown' /\ value <= value'
<1> USE ConstantTypes DEF Inv, TypeOK, ShowsNoMore, IsBatched
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv' /\ shown <= shown' /\ value <= value'
  OBVIOUS
<1>1. ASSUME NEW flushed \in 0..1, NEW amount \in 0..3, NEW isUrgent \in BOOLEAN,
             Event(flushed, amount, isUrgent)
      PROVE Inv' /\ shown <= shown' /\ value <= value'
  <2>1. /\ events' = events + 1 /\ events < Limit
        /\ value' = value + flushed + amount
        /\ allowed' = allowed + 1 \/ allowed' = allowed + 2
        /\ commits' \in commits..allowed'
    BY <1>1 DEF Event
  <2>2. shown' = value' \/ shown' = value + flushed \/ shown' = shown
    BY <1>1 DEF Event
  <2> QED BY <2>1, <2>2
<1>2. CASE Work
  BY <1>2 DEF Work
<1>3. CASE UNCHANGED vars
  BY <1>3 DEF vars
<1> QED BY <1>1, <1>2, <1>3 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Inv, TypeOK, ShowsNoMore, IsBatched
<1> QED BY <1>1, Step, PTL DEF Spec

THEOREM Growth == Spec => Grows
<1>1. Inv /\ [Next]_vars => [shown <= shown' /\ value <= value']_vars
  BY Step
<1> QED BY <1>1, Safety, PTL DEF Spec, Grows
=============================================================================
