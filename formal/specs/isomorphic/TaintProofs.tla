---------------------------- MODULE TaintProofs ----------------------------
EXTENDS Taint, FiniteSetTheorems, TLAPS

(* One call and different requests give as many uses as there are requests. *)
LEMMA HandOver ==
    ASSUME NEW R, IsFiniteSet(R), NEW value, NEW taint
    PROVE  LET S == {<<value, taint, request>> : request \in R}
           IN  IsFiniteSet(S) /\ Cardinality(S) = Cardinality(R)
<1> DEFINE S == {<<value, taint, request>> : request \in R}
           f == [request \in R |-> <<value, taint, request>>]
<1>1. f \in Bijection(R, S)
  BY DEF Bijection, Injection, Surjection, IsInjective
<1>2. ExistsBijection(R, S)
  BY <1>1 DEF ExistsBijection
<1> QED BY <1>2, FS_Bijection

Inv == TypeOK /\ CountsUses /\ OneUse

LEMMA OpenIsFinite == ASSUME TypeOK PROVE IsFiniteSet(open) /\ Cardinality(open) \in Nat
BY Types, FS_Subset, FS_CardinalityType DEF TypeOK

LEMMA TaintInv ==
    ASSUME Inv, NEW value \in Values, NEW taint \in Taints, Taint(value, taint) PROVE Inv'
<1> DEFINE new == <<value, taint, Nobody>>
<1>1. TypeOK' /\ OneUse'
  BY DEF Inv, TypeOK, Taint, OneUse
<1>2. ASSUME NEW other \in Values
      PROVE  /\ IsFiniteSet(UsesOf(other)')
             /\ count'[other] = Cardinality(UsesOf(other)')
  <2>1. CASE other = value
    <3>1. UsesOf(value)' = UsesOf(value) \cup {new} /\ new \notin UsesOf(value)
      BY DEF Inv, TypeOK, Taint, UsesOf
    <3>2. /\ IsFiniteSet(UsesOf(value) \cup {new})
          /\ Cardinality(UsesOf(value) \cup {new}) = Cardinality(UsesOf(value)) + 1
      BY <3>1, FS_AddElement DEF Inv, CountsUses
    <3> QED BY <2>1, <3>1, <3>2 DEF Inv, TypeOK, CountsUses, Taint
  <2>2. CASE other # value
    <3>1. UsesOf(other)' = UsesOf(other)
      BY <2>2 DEF Taint, UsesOf
    <3> QED BY <2>2, <3>1 DEF Inv, TypeOK, CountsUses, Taint
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>2 DEF Inv, CountsUses

LEMMA DieInv ==
    ASSUME Inv, NEW value \in Values, NEW taint \in Taints, Die(value, taint) PROVE Inv'
<1> DEFINE old == <<value, taint, Nobody>>
           heirs == {<<value, taint, request>> : request \in open}
           rest == UsesOf(value) \ {old}
<1>0. /\ IsFiniteSet(open) /\ Cardinality(open) \in Nat
      /\ IsFiniteSet(heirs) /\ Cardinality(heirs) = Cardinality(open)
  BY OpenIsFinite, HandOver DEF Inv
<1>1. old \in UsesOf(value) /\ IsFiniteSet(UsesOf(value)) /\ Nobody \notin open
  BY Types DEF Inv, Die, UsesOf, CountsUses, TypeOK
<1>2. /\ IsFiniteSet(rest) /\ Cardinality(rest) = Cardinality(UsesOf(value)) - 1
      /\ Cardinality(rest) \in Nat
  BY <1>1, FS_RemoveElement, FS_CardinalityType
<1>3. rest \cap heirs = {}
  BY <1>1 DEF Inv, OneUse, UsesOf, Die
<1>4. UsesOf(value)' = rest \cup heirs
  BY DEF Die, UsesOf
<1>5. /\ IsFiniteSet(rest \cup heirs)
      /\ Cardinality(rest \cup heirs) = Cardinality(rest) + Cardinality(heirs)
  BY <1>0, <1>2, <1>3, FS_Union, FS_EmptySet
<1>6. count'[value] = Cardinality(UsesOf(value)')
  BY <1>0, <1>2, <1>4, <1>5 DEF Inv, TypeOK, CountsUses, Die
<1>7. ASSUME NEW other \in Values, other # value
      PROVE  UsesOf(other)' = UsesOf(other) /\ count'[other] = count[other]
  BY <1>7 DEF Inv, TypeOK, Die, UsesOf
<1>8. count' \in [Values -> Nat]
  BY <1>0, <1>2, <1>4, <1>5, <1>6 DEF Inv, TypeOK, Die
<1>9. CountsUses'
  BY <1>4, <1>5, <1>6, <1>7 DEF Inv, CountsUses
<1>10. TypeOK'
  BY <1>8 DEF Inv, TypeOK, Die
<1>11. OneUse'
  <2> SUFFICES ASSUME NEW use \in uses', NEW other \in uses', use[2] = other[2], use[3] = Nobody
               PROVE  use = other
    BY DEF OneUse
  <2>1. use \in uses /\ use # old
    BY <1>1 DEF Die
  <2>2. CASE other \in uses
    BY <2>1, <2>2 DEF Inv, OneUse
  <2>3. CASE other \in heirs
    <3>1. use[2] = old[2] /\ old \in uses
      BY <2>3 DEF Die
    <3> QED BY <2>1, <3>1 DEF Inv, OneUse
  <2> QED BY <2>2, <2>3 DEF Die
<1> QED BY <1>9, <1>10, <1>11 DEF Inv

LEMMA StartInv == ASSUME Inv, NEW request \in Requests, Start(request) PROVE Inv'
BY DEF Inv, TypeOK, CountsUses, OneUse, UsesOf, Start

LEMMA EndInv == ASSUME Inv, NEW request \in Requests, End(request) PROVE Inv'
<1>1. ASSUME NEW value \in Values
      PROVE  /\ IsFiniteSet(UsesOf(value)')
             /\ count'[value] = Cardinality(UsesOf(value)')
             /\ count'[value] \in Nat
  <2> DEFINE S == UsesOf(value)
             gone == {use \in S : use[3] = request}
             kept == {use \in S : use[3] # request}
  <2>1. kept = UsesOf(value)' /\ S = kept \cup gone /\ kept \cap gone = {}
    BY DEF End, UsesOf
  <2>2. IsFiniteSet(S) /\ count[value] = Cardinality(S)
    BY DEF Inv, CountsUses
  <2>3. IsFiniteSet(kept) /\ IsFiniteSet(gone)
    BY <2>2, FS_Subset
  <2>4. Cardinality(S) = Cardinality(kept) + Cardinality(gone)
    BY <2>1, <2>3, FS_Union, FS_EmptySet, FS_CardinalityType
  <2>5. Cardinality(kept) \in Nat /\ Cardinality(gone) \in Nat
    BY <2>3, FS_CardinalityType
  <2>6. count'[value] = count[value] - Cardinality(gone)
    BY DEF End
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6
<1>2. CountsUses'
  BY <1>1 DEF CountsUses
<1>3. TypeOK'
  <2>1. count' \in [Values -> Nat]
    BY <1>1 DEF End
  <2> QED BY <2>1 DEF Inv, TypeOK, End
<1>4. OneUse'
  BY DEF Inv, OneUse, End
<1> QED BY <1>2, <1>3, <1>4 DEF Inv

THEOREM Safety == Spec => [](Inv /\ Protects)
<1>1. Init => Inv
  BY FS_EmptySet DEF Init, Inv, TypeOK, CountsUses, OneUse, UsesOf
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE UNCHANGED vars
    BY <2>1 DEF vars, Inv, TypeOK, CountsUses, OneUse, UsesOf
  <2>2. CASE Next
    BY <2>2, TaintInv, DieInv, StartInv, EndInv DEF Next
  <2> QED BY <2>1, <2>2
<1>3. Inv => Protects
  <2> SUFFICES ASSUME Inv, NEW value \in Values
               PROVE  count[value] > 0 <=> UsesOf(value) # {}
    BY DEF Protects
  <2>1. /\ IsFiniteSet(UsesOf(value)) /\ count[value] = Cardinality(UsesOf(value))
        /\ count[value] \in Nat
    BY DEF Inv, CountsUses, TypeOK
  <2> QED BY <2>1, FS_EmptySet
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Spec
=============================================================================
