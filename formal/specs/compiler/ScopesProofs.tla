---------------------------- MODULE ScopesProofs ----------------------------
EXTENDS Scopes, TLAPS

LEMMA JoinHasBoth ==
    ASSUME NEW a \in (0..Last) \X (0..Last), NEW b \in (0..Last) \X (0..Last)
    PROVE  /\ Join(a, b) \in (0..Last) \X (0..Last)
           /\ IsInside(a, Join(a, b))
           /\ IsInside(b, Join(a, b))
  BY OriginalType DEF Join, Min, Max, IsInside

LEMMA InsideInside ==
    ASSUME NEW a \in (0..Last) \X (0..Last), NEW b \in (0..Last) \X (0..Last),
           NEW c \in (0..Last) \X (0..Last), IsInside(a, b), IsInside(b, c)
    PROVE  IsInside(a, c)
  BY OriginalType DEF IsInside

THEOREM Safety == Spec => [](TypeOK /\ KeepsEachScope)
<1>1. Init => TypeOK /\ KeepsEachScope
  <2> SUFFICES ASSUME Init, NEW o \in Original PROVE IsInside(o, o)
    BY OriginalType DEF Init, TypeOK, KeepsEachScope
  <2> QED BY OriginalType DEF IsInside
<1>2. TypeOK /\ KeepsEachScope /\ [Merge]_scopes => (TypeOK /\ KeepsEachScope)'
  <2> SUFFICES ASSUME TypeOK, KeepsEachScope, [Merge]_scopes PROVE (TypeOK /\ KeepsEachScope)'
    OBVIOUS
  <2>1. CASE Merge
    <3>1. PICK a \in scopes, b \in scopes : scopes' = (scopes \ {a, b}) \cup {Join(a, b)}
      BY <2>1 DEF Merge
    <3>2. a \in (0..Last) \X (0..Last) /\ b \in (0..Last) \X (0..Last)
      BY DEF TypeOK
    <3>3. TypeOK'
      BY <3>1, <3>2, JoinHasBoth DEF TypeOK
    <3>4. ASSUME NEW o \in Original PROVE \E s \in scopes' : IsInside(o, s)
      <4>1. PICK s \in scopes : IsInside(o, s)
        BY DEF KeepsEachScope
      <4>2. CASE s \notin {a, b}
        BY <4>1, <4>2, <3>1
      <4>3. CASE s \in {a, b}
        <5>1. IsInside(s, Join(a, b)) /\ Join(a, b) \in (0..Last) \X (0..Last)
          BY <4>3, <3>2, JoinHasBoth
        <5>2. o \in (0..Last) \X (0..Last) /\ s \in (0..Last) \X (0..Last)
          BY <4>3, <3>2, OriginalType
        <5>3. IsInside(o, Join(a, b))
          BY <4>1, <5>1, <5>2, InsideInside
        <5> QED BY <5>3, <3>1
      <4> QED BY <4>2, <4>3
    <3> QED BY <3>3, <3>4 DEF KeepsEachScope
  <2>2. CASE UNCHANGED scopes
    BY <2>2 DEF TypeOK, KeepsEachScope
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>2, PTL DEF Spec

(* Once no two scopes cross, all are nested or apart. *)
THEOREM TypeOK /\ ~(ENABLED Merge) => IsNested
  <1> SUFFICES ASSUME TypeOK, ~(ENABLED Merge) PROVE IsNested
    OBVIOUS
  <1>1. (ENABLED Merge) <=> \E a, b \in scopes : Crosses(a, b)
    BY ExpandENABLED DEF Merge
  <1> QED BY <1>1 DEF IsNested, Crosses
=============================================================================
