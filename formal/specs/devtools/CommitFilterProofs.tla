------------------------- MODULE CommitFilterProofs -------------------------
EXTENDS CommitFilter, TLAPS, NaturalsInduction

ASSUME ConstantTypes == Size \in Nat /\ NoCommit \notin Commits

Inv == SelectsShown

LEMMA HasEnds ==
  ASSUME NEW set \in SUBSET Commits, set # {}
  PROVE First(set) \in set /\ Last(set) \in set
<1> DEFINE IsIn(k) == k \in set
           Mirror(k) == Size - 1 - k \in set
<1>1. PICK some \in set : some \in 0..(Size - 1)
  BY DEF Commits
<1>2. Size \in Nat /\ set \subseteq 0..(Size - 1) /\ some \in Nat /\ Size - 1 - some \in Nat
  BY <1>1, ConstantTypes DEF Commits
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
  <2>1. Mirror(Size - 1 - some)
    BY <1>1, <1>2
  <2> HIDE DEF Mirror
  <2>2. PICK low \in Nat : Mirror(low) /\ \A k \in 0..(low - 1) : ~Mirror(k)
    <3> DEFINE start == Size - 1 - some
    <3>1. start \in Nat /\ Mirror(start)
      BY <1>2, <2>1
    <3> HIDE DEF start
    <3> QED BY <3>1, SmallestNatural, Isa
  <2> USE DEF Mirror
  <2>3. ASSUME NEW other \in set PROVE other <= Size - 1 - low
    <3>1. other \in 0..(Size - 1) /\ Size - 1 - (Size - 1 - other) = other
      BY <1>2
    <3>2. Mirror(Size - 1 - other)
      BY <3>1
    <3> HIDE DEF Mirror
    <3> QED BY <1>2, <2>2, <3>1, <3>2
  <2> QED BY <2>2, <2>3
<1> QED BY <1>3, <1>4 DEF First, Last

THEOREM Safety == Spec => []SelectsShown
<1>1. Init => Inv
  BY DEF Init, Inv, SelectsShown
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv, SelectsShown
  <2>0. \A on, least : Shown(on, least) \in SUBSET Commits
    BY DEF Shown
  <2>1. \A set \in SUBSET Commits : Adjust(set) = NoCommit \/ Adjust(set) \in set
    BY HasEnds DEF Adjust, Before
  <2>2. ASSUME NEW on \in BOOLEAN, Switch(on) PROVE Inv'
    BY <2>0, <2>1, <2>2 DEF Switch, Shown
  <2>3. ASSUME NEW least \in Limits, SetLimit(least) PROVE Inv'
    BY <2>0, <2>1, <2>3 DEF SetLimit, Shown
  <2>4. ASSUME NEW commit \in Commits, Select(commit) PROVE Inv'
    BY <2>4 DEF Select, Shown
  <2>5. CASE GoToNext
    <3>1. Shown(isOn, limit) # {} /\ Shown(isOn, limit)' = Shown(isOn, limit)
      BY <2>5 DEF GoToNext, Shown
    <3> QED BY <2>0, <2>5, <3>1, HasEnds DEF GoToNext, After
  <2>6. CASE GoToPrevious
    <3>1. Shown(isOn, limit) # {} /\ Shown(isOn, limit)' = Shown(isOn, limit)
      BY <2>6 DEF GoToPrevious, Shown
    <3> QED BY <2>0, <2>6, <3>1, HasEnds DEF GoToPrevious, Before
  <2>7. CASE UNCHANGED vars
    BY <2>7 DEF vars, Shown
  <2> QED BY <2>2, <2>3, <2>4, <2>5, <2>6, <2>7 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec, Inv
=============================================================================
