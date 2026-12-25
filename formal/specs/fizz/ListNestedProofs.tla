-------------------------- MODULE ListNestedProofs --------------------------
(* The orders of both lists hold for lists of any length. *)
EXTENDS ListNested, TLAPS

ASSUME CountType == Count \in Nat /\ Inner \in Nat /\ Inner <= Count

Inv == TypeOK /\ ShowsWhatIsReady /\ InnerIsInOrder /\ OuterIsInOrder

LEMMA Rows == Nested \subseteq Row /\ \A row \in Row \ Nested, other \in Nested : other < row
  BY CountType DEF Nested, Row

LEMMA InitInv == Init => Inv
  BY Rows DEF Init, Inv, TypeOK, ShowsWhatIsReady, InnerIsInOrder, OuterIsInOrder, Fits

LEMMA NextInv == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. CASE Next
  <2>1. TypeOK'
    BY <1>1 DEF Next, Inv, TypeOK
  <2> QED BY <1>1, <2>1 DEF Next, Inv, ShowsWhatIsReady, InnerIsInOrder, OuterIsInOrder
<1>2. CASE UNCHANGED vars
  BY <1>2 DEF vars, Inv, TypeOK, ShowsWhatIsReady, InnerIsInOrder, OuterIsInOrder
<1> QED BY <1>1, <1>2

LEMMA InvWaits == Inv => WaitsForTheInnerList
  BY Rows DEF Inv, OuterIsInOrder, Fits, WaitsForTheInnerList

LEMMA InvIsOne == Inv => IsOneList
<1> SUFFICES ASSUME Inv, outer = "forwards", inner = "forwards",
                    NEW row \in Row, NEW other \in Row, shown[row], other < row
             PROVE  shown[other]
  BY DEF IsOneList
<1>1. CASE row \in Nested
  <2>1. other \in Nested
    BY <1>1, CountType DEF Nested, Row
  <2> QED BY <1>1, <2>1 DEF Inv, InnerIsInOrder, Fits
<1>2. CASE row \notin Nested
  BY <1>2 DEF Inv, OuterIsInOrder, Fits
<1> QED BY <1>1, <1>2

LEMMA InvAllAtOnce == Inv => ShowsAllAtOnce
  BY DEF Inv, OuterIsInOrder, Fits, ShowsWhatIsReady, ShowsAllAtOnce

THEOREM Safety ==
    Spec => [](TypeOK /\ ShowsWhatIsReady /\ InnerIsInOrder /\ OuterIsInOrder
                 /\ WaitsForTheInnerList /\ IsOneList /\ ShowsAllAtOnce)
<1>1. Inv => TypeOK /\ ShowsWhatIsReady /\ InnerIsInOrder /\ OuterIsInOrder
               /\ WaitsForTheInnerList /\ IsOneList /\ ShowsAllAtOnce
  BY InvWaits, InvIsOne, InvAllAtOnce DEF Inv
<1> QED BY <1>1, InitInv, NextInv, PTL DEF Spec

THEOREM Keeps == Spec => NeverTakesBack
<1>1. [Next]_vars => [\A row \in Row : shown[row] => shown'[row]]_vars
  BY DEF Next, vars
<1> QED BY <1>1, PTL DEF Spec, NeverTakesBack
=============================================================================
