------------------------ MODULE GestureCommitProofs ------------------------
EXTENDS GestureCommit, TLAPS

Inv == TypeOK /\ ActiveIsNotShown

LEMMA Step == Inv /\ [Next]_vars => Inv' /\ (due /\ shown' # shown => shown' = Swiped)
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv' /\ (due /\ shown' # shown => shown' = Swiped)
  OBVIOUS
<1> USE ConstantTypes DEF Inv, TypeOK, ActiveIsNotShown
<1>1. CASE Start
  BY <1>1 DEF Start
<1>2. CASE End
  BY <1>2 DEF End
<1>3. CASE Commit
  BY <1>3 DEF Commit
<1>4. CASE UNCHANGED vars
  BY <1>4 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Next

THEOREM Safety == Spec => []Inv /\ EndStateFirst
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Inv, TypeOK, ActiveIsNotShown
<1> QED BY <1>1, Step, PTL DEF Spec, EndStateFirst
=============================================================================
