-------------------------- MODULE RevealOrderProofs --------------------------
(* For any number of rows. *)
EXTENDS RevealOrder, TLAPS

ASSUME CountType == Count \in Nat

Inv == TypeOK /\ IsInOrder /\ ShowsOneFallback

LEMMA BeforeType == \A row \in Row : row \in Before(row) /\ Before(row) \subseteq Row
BY CountType DEF Before, Row, Sequence

LEMMA WaitingType == ASSUME NEW rows \in SUBSET Row PROVE Waiting(rows) \subseteq rows
BY DEF Waiting

LEMMA OneIsNext ==
    ASSUME NEW rows \in SUBSET Row, order \in Sequence, tail # "visible",
           NEW one \in Waiting(rows), NEW other \in Waiting(rows)
    PROVE  one = other
BY CountType DEF Waiting, IsNext, Row, Sequence

LEMMA Step == Inv /\ [Next]_vars => Inv' /\ shown \subseteq shown'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv' /\ shown \subseteq shown'
  OBVIOUS
<1> USE DEF Sequence
<1>1. ASSUME NEW row \in Row, Load(row) PROVE Inv' /\ shown \subseteq shown'
  BY <1>1 DEF Load, Inv, TypeOK, IsInOrder, ShowsOneFallback, Before
<1>2. ASSUME NEW rows \in SUBSET Row, Commit(rows) PROVE Inv' /\ shown \subseteq shown'
  <2>1. rows \subseteq loaded
    BY <1>2, BeforeType DEF Commit, Ready
  <2>2. TypeOK'
    BY <1>2, <2>1, WaitingType DEF Commit, Inv, TypeOK
  <2>3. IsInOrder'
    BY <1>2 DEF Commit, IsInOrder, Before
  <2>4. ShowsOneFallback'
    BY <1>2, OneIsNext DEF Commit, ShowsOneFallback
  <2> QED BY <1>2, <2>2, <2>3, <2>4 DEF Inv, Commit
<1>4. ASSUME NEW newOrder \in Order, NEW newTail \in Tail, Ask(newOrder, newTail)
      PROVE  Inv' /\ shown \subseteq shown'
  BY <1>4 DEF Ask, Inv, TypeOK, IsInOrder, ShowsOneFallback, Order, Sequence, Tail
<1>3. CASE UNCHANGED vars
  BY <1>3 DEF vars, Inv, TypeOK, IsInOrder, ShowsOneFallback, Before
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Next

THEOREM Safety == Spec => []Inv /\ StaysOnTheScreen
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, IsInOrder, ShowsOneFallback
<1> QED BY <1>1, Step, PTL DEF Spec, StaysOnTheScreen
=============================================================================
