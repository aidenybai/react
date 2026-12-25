----------------------------- MODULE LruProofs -----------------------------
EXTENDS Lru, TLAPS

Inv == TypeOK /\ KeepsEach

LEMMA AddInv == ASSUME Inv, Add PROVE Inv'
<1>1. /\ Len(order) \in Nat /\ made \in Nat
      /\ order' = [n \in 1..(Len(order) + 1) |-> IF n = 1 THEN made + 1 ELSE order[n - 1]]
  BY DEF Inv, TypeOK, Add
<1>2. \A n \in 1..Len(order) : order[n] \in 1..made
  BY DEF Inv, KeepsEach, Kept
<1>3. order' \in Seq(Nat) /\ Len(order') = Len(order) + 1
  BY <1>1, <1>2
<1>4. Kept' = Kept \cup {made + 1}
  <2>1. ASSUME NEW n \in 1..Len(order) PROVE n + 1 \in 1..Len(order') /\ order'[n + 1] = order[n]
    BY <1>1, <1>3
  <2>2. 1 \in 1..Len(order') /\ order'[1] = made + 1
    BY <1>1, <1>3
  <2>3. ASSUME NEW n \in 1..Len(order'), n # 1
        PROVE  n - 1 \in 1..Len(order) /\ order'[n] = order[n - 1]
    BY <1>1, <1>3, <2>3
  <2> QED BY <2>1, <2>2, <2>3 DEF Kept
<1>5. \A m, n \in 1..Len(order') : m # n => order'[m] # order'[n]
  BY <1>1, <1>2, <1>3 DEF Inv, KeepsEach
<1>6. made + 1 \notin gone /\ gone' = gone /\ made' = made + 1
  BY <1>1 DEF Inv, KeepsEach, Add
<1>7. 1..(made + 1) = (1..made) \cup {made + 1}
  BY <1>1
<1>8. TypeOK'
  BY <1>1, <1>3 DEF Inv, TypeOK, Add
<1> QED BY <1>4, <1>5, <1>6, <1>7, <1>8, <1>2 DEF Inv, KeepsEach, Kept

LEMMA AccessInv == ASSUME Inv, NEW place \in 1..Len(order), Access(place) PROVE Inv'
<1>1. /\ Len(order) \in Nat /\ order \in Seq(Nat)
      /\ order' = ToFront(place)
  BY DEF Inv, TypeOK, Access
<1>2. order' \in Seq(Nat) /\ Len(order') = Len(order)
  BY <1>1 DEF ToFront
<1>3. ASSUME NEW n \in 1..Len(order)
      PROVE  \E m \in 1..Len(order) :
                order'[n] = order[m] /\ m = (IF n = 1 THEN place ELSE IF n <= place THEN n - 1 ELSE n)
  BY <1>1 DEF ToFront
<1>4. ASSUME NEW m \in 1..Len(order) PROVE \E n \in 1..Len(order) : order'[n] = order[m]
  <2>1. CASE m = place
    BY <2>1, <1>1 DEF ToFront
  <2>2. CASE m < place
    <3>1. m + 1 \in 1..Len(order) /\ order'[m + 1] = order[m]
      BY <2>2, <1>1 DEF ToFront
    <3> QED BY <3>1
  <2>3. CASE m > place
    BY <2>3, <1>1 DEF ToFront
  <2> QED BY <2>1, <2>2, <2>3, <1>1
<1>5. Kept' = Kept
  BY <1>2, <1>3, <1>4 DEF Kept
<1>6. \A m, n \in 1..Len(order') : m # n => order'[m] # order'[n]
  BY <1>1, <1>2, <1>3 DEF Inv, KeepsEach
<1> QED BY <1>2, <1>5, <1>6 DEF Inv, TypeOK, KeepsEach, Access

LEMMA CleanUpInv ==
    ASSUME Inv, CleanUp
    PROVE  /\ Inv'
           /\ Len(order') <= limit
           /\ gone' # gone => Len(order') = limit
<1> DEFINE kept == IF Len(order) > limit THEN limit ELSE Len(order)
<1>1. /\ Len(order) \in Nat /\ limit \in Nat /\ kept \in 0..Len(order) /\ kept <= limit
      /\ order \in Seq(Nat)
      /\ order' = [n \in 1..kept |-> order[n]]
      /\ gone' = gone \cup {order[n] : n \in (kept + 1)..Len(order)}
  BY DEF Inv, TypeOK, CleanUp
<1>2. kept # Len(order) => kept = limit
  OBVIOUS
<1> HIDE DEF kept
<1>3. order' \in Seq(Nat) /\ Len(order') = kept /\ \A n \in 1..kept : order'[n] = order[n]
  BY <1>1
<1>4. 1..Len(order) = (1..kept) \cup ((kept + 1)..Len(order))
  BY <1>1
<1>5. Kept = Kept' \cup {order[n] : n \in (kept + 1)..Len(order)}
  BY <1>3, <1>4 DEF Kept
<1>6. Kept' \cap {order[n] : n \in (kept + 1)..Len(order)} = {}
  BY <1>1, <1>3 DEF Inv, KeepsEach, Kept
<1>7. KeepsEach'
  <2>1. \A m, n \in 1..Len(order') : m # n => order'[m] # order'[n]
    BY <1>1, <1>3 DEF Inv, KeepsEach
  <2>2. Kept' \cup gone' = 1..made /\ Kept' \cap gone' = {}
    BY <1>1, <1>5, <1>6 DEF Inv, KeepsEach
  <2> QED BY <2>1, <2>2 DEF KeepsEach, CleanUp
<1>8. gone' \subseteq Nat
  BY <1>1 DEF Inv, TypeOK
<1>9. TypeOK'
  BY <1>3, <1>8 DEF Inv, TypeOK, CleanUp
<1>10. gone' # gone => kept = limit
  <2>1. CASE kept = Len(order)
    <3>1. (kept + 1)..Len(order) = {}
      BY <1>1, <2>1
    <3>2. gone' = gone
      BY <1>1, <3>1
    <3> QED BY <3>2
  <2>2. CASE kept # Len(order)
    BY <1>2, <2>2
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>3, <1>7, <1>9, <1>10 DEF Inv

LEMMA SetLimitInv == ASSUME Inv, NEW size \in Limits, SetLimit(size) PROVE Inv'
BY Types DEF Inv, TypeOK, KeepsEach, Kept, SetLimit

LEMMA NextInv == ASSUME Inv, [Next]_vars PROVE Inv'
<1>1. CASE UNCHANGED vars
  BY <1>1 DEF vars, Inv, TypeOK, KeepsEach, Kept
<1>2. CASE Next
  BY <1>2, AddInv, AccessInv, CleanUpInv, SetLimitInv DEF Next
<1> QED BY <1>1, <1>2

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY Types DEF Init, Inv, TypeOK, KeepsEach, Kept
<1> QED BY <1>1, NextInv, PTL DEF Spec

THEOREM Cleaning == Spec => CleansUp
<1> DEFINE Step == /\ scheduled /\ ~scheduled' => Len(order') <= limit
                   /\ gone' # gone => Len(order') = limit
<1>1. Inv /\ [Next]_vars => [Step]_vars
  <2> SUFFICES ASSUME Inv, Next PROVE Step
    BY DEF vars
  <2>1. CASE CleanUp
    BY <2>1, CleanUpInv
  <2>2. CASE ~CleanUp
    BY <2>2 DEF Next, Add, Access, SetLimit, Inv, TypeOK
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, Safety, PTL DEF Spec, CleansUp
=============================================================================
