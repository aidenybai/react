--------------------------- MODULE PendingProofs ---------------------------
EXTENDS Pending, TLAPS

ASSUME MostType == Most \in Nat

Inv == TypeOK /\ CountsWhatIsLeft /\ EndsWhenNothingIsLeft

LEMMA Start == Init => Inv
BY DEF Init, Inv, TypeOK, CountsWhatIsLeft, EndsWhenNothingIsLeft

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE DEF Inv, TypeOK, CountsWhatIsLeft, EndsWhenNothingIsLeft
<1>1. CASE Work
  BY <1>1, MostType DEF Work
<1>2. CASE UNCHANGED vars
  BY <1>2 DEF vars
<1> QED BY <1>1, <1>2 DEF Next

THEOREM Safety == Spec => []Inv
BY Start, Step, PTL DEF Spec

THEOREM Final == Spec => EndIsFinal
<1>1. [Next]_vars => [ended => UNCHANGED vars]_vars
  BY DEF Next, Work, vars
<1> QED BY <1>1, PTL DEF Spec, EndIsFinal
=============================================================================
