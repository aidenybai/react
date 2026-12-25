-------------------------- MODULE ListStagesProofs --------------------------
(* The order holds over both renders, for lists of any length. *)
EXTENDS ListStages, TLAPS

ASSUME CountType == Count \in Nat

Inv ==
    /\ TypeOK /\ Fits(order, shown, ready)
    /\ NothingIsLost /\ LeavesTheEnd

LEMMA NextInv == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE DEF Inv
<1>1. CASE Start
  BY <1>1 DEF Start, TypeOK, Fits, NothingIsLost, LeavesTheEnd
<1>2. CASE Stop
  <2>1. TypeOK' /\ Fits(order, shown, ready)' /\ NothingIsLost'
    BY <1>2 DEF Stop, TypeOK, Fits, NothingIsLost, Stages
  <2>2. LeavesTheEnd'
    BY <1>2 DEF Stop, TypeOK, Fits, LeavesTheEnd
  <2> QED BY <2>1, <2>2
<1>3. CASE Resume
  BY <1>3 DEF Resume, Show, TypeOK, Fits, NothingIsLost, LeavesTheEnd, Stages
<1>4. ASSUME Settle \/ UNCHANGED ready,
             IF stage = "request" THEN Show ELSE shown' = shown,
             UNCHANGED <<order, stage, left>>
      PROVE  Inv'
  <2>1. ready' \in [Row -> BOOLEAN] /\ \A row \in Row : ready[row] => ready'[row]
    BY <1>4 DEF Settle, TypeOK
  <2>2. CASE stage = "request"
    BY <1>4, <2>1, <2>2 DEF Show, TypeOK, Fits, NothingIsLost, LeavesTheEnd
  <2>3. CASE stage # "request"
    BY <1>4, <2>1, <2>3 DEF TypeOK, Fits, NothingIsLost, LeavesTheEnd
  <2> QED BY <2>2, <2>3
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars, TypeOK, Fits, NothingIsLost, LeavesTheEnd
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Safety ==
    Spec => [](TypeOK /\ ShowsWhatIsReady /\ InOrder /\ Together /\ NothingIsLost /\ LeavesTheEnd)
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, Fits, NothingIsLost, LeavesTheEnd, Stages
<1>2. Inv => TypeOK /\ ShowsWhatIsReady /\ InOrder /\ Together /\ NothingIsLost /\ LeavesTheEnd
  BY DEF Inv, Fits, ShowsWhatIsReady, InOrder, Together
<1> QED BY <1>1, <1>2, NextInv, PTL DEF Spec

THEOREM Keeps == Spec => NeverTakesBack
<1>1. ASSUME Inv, [Next]_vars PROVE [\A row \in Row : shown[row] => shown'[row]]_vars
  BY <1>1 DEF Next, Start, Stop, Resume, Show, Inv, NothingIsLost, vars
<1>2. Init => Inv
  BY DEF Init, Inv, TypeOK, Fits, NothingIsLost, LeavesTheEnd, Stages
<1> QED BY <1>1, <1>2, NextInv, PTL DEF Spec, NeverTakesBack
=============================================================================
