------------------------ MODULE ErrorBoundariesProofs ------------------------
(* For any number of boundaries. *)
EXTENDS ErrorBoundaries, TLAPS

ASSUME CountType == Count \in Nat

Inv == TypeOK /\ OneFallback /\ BrokenNeverCatches /\ RemovedIsForgotten
Keeps == \A level \in marked : IsMounted(level)' => level \in marked'

LEMMA Step == Inv /\ [Next]_vars => Inv' /\ Keeps
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv' /\ Keeps
  OBVIOUS
<1> USE CountType DEF Inv, TypeOK, OneFallback, BrokenNeverCatches, RemovedIsForgotten, Keeps,
     IsMounted, Level
<1>1. CASE Reset
  BY <1>1 DEF Reset
<1>2. ASSUME NEW components \in SUBSET Level, NEW fallbacks \in SUBSET Level,
             Change(components, fallbacks)
      PROVE  Inv' /\ Keeps
  <2>1. ASSUME NEW boundary \in failed PROVE boundary \notin fallbacks
    BY <1>2, <2>1 DEF Change
  <2> QED BY <1>2, <2>1 DEF Change
<1>4. ASSUME NEW level \in Level, Throw(level) PROVE Inv' /\ Keeps
  <2>1. ASSUME NEW boundary \in Level, IsCatcher(boundary, level), failed' = {boundary},
               marked' = {other \in marked : other < boundary}, isDead' = FALSE,
               broken' = broken
        PROVE  Inv' /\ Keeps
    BY <2>1 DEF IsCatcher
  <2>2. ASSUME isDead' = TRUE, failed' = {}, marked' = {}, broken' = broken
        PROVE  Inv' /\ Keeps
    BY <2>2
  <2> QED BY <1>4, <2>1, <2>2 DEF Throw
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars
<1> QED BY <1>1, <1>2, <1>4, <1>5 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, OneFallback, BrokenNeverCatches, RemovedIsForgotten
<1> QED BY <1>1, Step, PTL DEF Spec

THEOREM Outside == Spec => KeepsTheOutside
<1>1. Inv /\ [Next]_vars => [Keeps]_vars
  BY Step
<1>2. Keeps => \A level \in marked : IsMounted(level)' => level \in marked'
  BY DEF Keeps
<1> QED BY <1>1, <1>2, Safety, PTL DEF Spec, KeepsTheOutside, Keeps
=============================================================================
