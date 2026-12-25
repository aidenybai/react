----------------------------- MODULE StepsProofs -----------------------------
EXTENDS Steps, TLAPS, NaturalsInduction

ASSUME ConstantTypes == Page \in Nat /\ Limit \in Nat /\ Page <= Limit

Inv == TypeOK /\ SelectsStep /\ FollowsEnd

LEMMA HasEnds ==
  ASSUME NEW set \in SUBSET Ids, set # {}
  PROVE /\ First(set) \in set /\ \A other \in set : First(set) <= other
        /\ Last(set) \in set /\ \A other \in set : other <= Last(set)
<1> DEFINE IsIn(k) == k \in set
           Mirror(k) == Limit - k \in set
<1>1. PICK some \in set : TRUE
  OBVIOUS
<1>2. set \subseteq 0..Limit /\ some \in Nat /\ Limit - some \in Nat
  BY <1>1, ConstantTypes DEF Ids
<1>3. \E low \in set : \A other \in set : low <= other
  <2>1. IsIn(some)
    BY <1>1
  <2> HIDE DEF IsIn
  <2>2. PICK low \in Nat : IsIn(low) /\ \A k \in 0..(low - 1) : ~IsIn(k)
    BY <1>2, <2>1, SmallestNatural, Isa
  <2> USE DEF IsIn
  <2>3. ASSUME NEW other \in set PROVE low <= other
    BY <1>2, <2>2
  <2> QED BY <2>2, <2>3
<1>4. \E high \in set : \A other \in set : other <= high
  <2>1. Mirror(Limit - some)
    BY <1>1, <1>2, ConstantTypes
  <2>2. PICK low \in Nat : Mirror(low) /\ \A k \in 0..(low - 1) : ~Mirror(k)
    <3> DEFINE start == Limit - some
    <3>1. start \in Nat /\ Mirror(start)
      BY <1>2, <2>1
    <3> HIDE DEF start, Mirror
    <3> QED BY <3>1, SmallestNatural, Isa
  <2>3. ASSUME NEW other \in set PROVE other <= Limit - low
    <3>1. other \in 0..Limit /\ Limit - (Limit - other) = other
      BY <1>2, ConstantTypes
    <3>2. Mirror(Limit - other)
      BY <3>1
    <3> HIDE DEF Mirror
    <3> QED BY <1>2, <2>2, <3>1, <3>2, ConstantTypes
  <2> QED BY <2>2, <2>3
<1> QED BY <1>3, <1>4 DEF First, Last

THEOREM Safety == Spec => [](TypeOK /\ SelectsStep /\ FollowsEnd)
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Inv, TypeOK, SelectsStep, FollowsEnd, Ids, After
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE ConstantTypes DEF Inv, TypeOK, SelectsStep, FollowsEnd
  <2>0. Ids \subseteq Nat /\ \A id : Before(id) \in SUBSET Ids /\ After(id) \in SUBSET Ids
    BY DEF Ids, Before, After
  <2>1. ASSUME NEW id \in steps, Move(id) PROVE Inv'
    BY <2>1 DEF Move
  <2>2. CASE Mount
    BY <2>2 DEF Mount, Ids, After
  <2>3. ASSUME NEW id \in Ids, Unmount(id) PROVE Inv'
    <3>1. steps \ {id} \in SUBSET Ids /\ Page \in steps \ {id}
      BY <2>3 DEF Unmount
    <3>2. Last(steps \ {id}) \in steps \ {id} /\ \A other \in steps \ {id} : other <= Last(steps \ {id})
      BY <3>1, HasEnds
    <3> QED BY <2>0, <2>3, <3>1, <3>2 DEF Unmount, After
  <2>4. ASSUME NEW id \in Ids, GoTo(id) PROVE Inv'
    BY <2>1, <2>4 DEF GoTo
  <2>5. ASSUME NEW id \in Ids, Toggle(id) PROVE Inv'
    <3>1. CASE id = Page \/ selected < id
      BY <2>1, <2>5, <3>1 DEF Toggle
    <3>2. CASE ~(id = Page \/ selected < id)
      <4>1. Page \in Before(id)
        BY <2>0, <3>2 DEF Before, Ids
      <4>2. Last(Before(id)) \in steps
        BY <2>0, <4>1, HasEnds DEF Before
      <4> QED BY <2>1, <2>5, <3>2, <4>2 DEF Toggle
    <3> QED BY <3>1, <3>2
  <2>6. CASE GoBack
    <3>1. Last(Before(selected)) \in steps
      BY <2>0, <2>6, HasEnds DEF GoBack, Before
    <3> QED BY <2>1, <2>6, <3>1 DEF GoBack
  <2>7. CASE GoOn
    <3>1. First(After(selected)) \in steps
      BY <2>0, <2>7, HasEnds DEF GoOn, After
    <3> QED BY <2>1, <2>7, <3>1 DEF GoOn
  <2>8. CASE Play
    BY <2>8 DEF Play
  <2>9. CASE Tick
    <3>1. First(After(selected)) \in steps
      BY <2>0, <2>9, HasEnds DEF Tick, After
    <3> QED BY <2>9, <3>1 DEF Tick
  <2>10. CASE UNCHANGED vars
    BY <2>10 DEF vars, After
  <2> QED BY <2>2, <2>3, <2>4, <2>5, <2>6, <2>7, <2>8, <2>9, <2>10 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec, Inv
=============================================================================
