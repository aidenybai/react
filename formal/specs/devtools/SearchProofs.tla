----------------------------- MODULE SearchProofs -----------------------------
EXTENDS Search, SequenceTheorems, TLAPS

ASSUME ConstantTypes ==
    /\ App \notin Children
    /\ 0 \notin Children \cup {App}

LEMMA FindType == ASSUME NEW s \in Seq(Rows), NEW t PROVE Find(s, t) \in Seq(Rows)
  BY DEF Find

LEMMA RemoveType ==
    ASSUME NEW s \in Seq(Rows), NEW child
    PROVE Without(s, child) \in Seq(Rows)
  BY DEF Without

LEMMA FindNothing == \A s \in Seq(Rows) : Find(s, {}) = <<>>
<1> DEFINE P(s) == Find(s, {}) = <<>>
<1>1. P(<<>>)
  BY DEF Find
<1>2. ASSUME NEW s \in Seq(Rows), NEW row \in Rows, P(s) PROVE P(Append(s, row))
  BY <1>2 DEF Find
<1> HIDE DEF P
<1>3. \A s \in Seq(Rows) : P(s)
  BY <1>1, <1>2, SequencesInductionAppend, Isa
<1> QED BY <1>3 DEF P

(* A search and a removal can happen in any order. *)
LEMMA Commute ==
    ASSUME NEW t, NEW child
    PROVE \A s \in Seq(Rows) : Find(Without(s, child), t) = Without(Find(s, t), child)
<1> DEFINE P(s) == Find(Without(s, child), t) = Without(Find(s, t), child)
<1>1. P(<<>>)
  BY DEF Find, Without
<1>2. ASSUME NEW s \in Seq(Rows), NEW row \in Rows, P(s) PROVE P(Append(s, row))
  <2>1. Find(s, t) \in Seq(Rows) /\ Without(s, child) \in Seq(Rows)
    BY FindType, RemoveType
  <2>2. ASSUME NEW u \in Seq(Rows)
        PROVE Find(Append(u, row), t) = IF row \in t THEN Append(Find(u, t), row) ELSE Find(u, t)
    BY DEF Find
  <2>3. ASSUME NEW u \in Seq(Rows)
        PROVE Without(Append(u, row), child)
                = IF row # child THEN Append(Without(u, child), row) ELSE Without(u, child)
    BY DEF Without
  <2> QED BY <1>2, <2>1, <2>2, <2>3
<1> HIDE DEF P
<1>3. \A s \in Seq(Rows) : P(s)
  BY <1>1, <1>2, SequencesInductionAppend, Isa
<1> QED BY <1>3 DEF P

Inv == TypeOK /\ Fresh /\ InRange

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  <2> SUFFICES ASSUME Init PROVE Inv
    OBVIOUS
  <2>1. Find(rows, {}) = <<>>
    BY FindNothing DEF Init, Rows
  <2>3. Fresh
    BY <2>1 DEF Init, Fresh
  <2> QED BY <2>3, ConstantTypes DEF Init, Inv, TypeOK, InRange, Rows
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv
  <2>1. ASSUME NEW child \in Children, Mount(child) PROVE Inv'
    <3>1. rows' \in Seq(Rows)
      BY <2>1 DEF Mount, TypeOK, Rows
    <3>2. Find(rows', text) \in Seq(Rows)
      BY <3>1, FindType
    <3>3. TypeOK' /\ Fresh'
      BY <2>1, <3>1, <3>2 DEF Mount, TypeOK, Fresh, Rows
    <3>4. Len(results) <= Len(results')
      <4>1. Find(rows, text) \in Seq(Rows)
        BY FindType DEF TypeOK
      <4>2. Find(rows', text) = IF child \in text
                                THEN Append(Find(rows, text), child) ELSE Find(rows, text)
        BY <2>1 DEF Mount, TypeOK, Find, Rows
      <4> QED BY <2>1, <4>1, <4>2 DEF Mount, Fresh, Rows
    <3>5. InRange'
      BY <2>1, <3>3, <3>4 DEF Mount, TypeOK, InRange
    <3> QED BY <3>3, <3>5
  <2>2. ASSUME NEW child \in Children, Unmount(child) PROVE Inv'
    <3>1. rows' \in Seq(Rows) /\ results' \in Seq(Rows)
      BY <2>2, RemoveType DEF Unmount, TypeOK
    <3>2. TypeOK'
      BY <2>2, <3>1 DEF Unmount, TypeOK, Rows, Min
    <3>3. Fresh'
      BY <2>2, Commute DEF Unmount, TypeOK, Fresh
    <3>4. InRange'
      <4>1. CASE results = <<>>
        BY <2>2, <4>1 DEF Unmount, InRange, Min, Without
      <4>2. CASE results # <<>>
        BY <2>2, <3>1, <4>2 DEF Unmount, InRange, Min, TypeOK
      <4> QED BY <4>1, <4>2
    <3> QED BY <3>2, <3>3, <3>4
  <2>3. ASSUME NEW t \in Texts, Type(t) PROVE Inv'
    <3> DEFINE found == Find(rows, t)
               kept == Position(found, selected)
               next == IF found = <<>> THEN 0
                       ELSE IF searching /\ kept # 0 THEN kept
                       ELSE IF index = 0 THEN Nearest(found)
                       ELSE Min(index, Len(found))
    <3>1. found \in Seq(Rows)
      BY FindType DEF TypeOK
    <3>2. kept # 0 => kept \in DOMAIN found
      <4>1. (\E i \in DOMAIN found : found[i] = selected)
              => (CHOOSE i \in DOMAIN found : found[i] = selected) \in DOMAIN found
        OBVIOUS
      <4> QED BY <4>1 DEF Position
    <3>3. found # <<>> => Nearest(found) \in DOMAIN found
      <4> SUFFICES ASSUME found # <<>> PROVE Nearest(found) \in DOMAIN found
        OBVIOUS
      <4> DEFINE below == {i \in DOMAIN found : Position(rows, found[i]) > Position(rows, selected)}
      <4>1. CASE below = {}
        BY <3>1, <4>1 DEF Nearest
      <4>2. CASE below # {}
        <5>1. below \subseteq Nat
          BY <3>1
        <5>2. \E i \in below : \A j \in below : i <= j
          <6>1. PICK i \in below : TRUE
            BY <4>2
          <6> DEFINE Q(n) == n \in below
          <6>2. i \in Nat /\ Q(i)
            BY <5>1, <6>1
          <6> HIDE DEF Q
          <6>3. \E n \in Nat : Q(n) /\ \A m \in 0..(n - 1) : ~Q(m)
            BY <6>2, SmallestNatural, Isa
          <6> QED BY <5>1, <6>3 DEF Q
        <5>3. (CHOOSE i \in below : \A j \in below : i <= j) \in below
          BY <5>2
        <5> QED BY <4>2, <5>3 DEF Nearest
      <4> QED BY <4>1, <4>2
    <3>4. found # <<>> /\ index # 0 => Min(index, Len(found)) \in DOMAIN found
      BY <3>1 DEF TypeOK, Min
    <3>5. IF found = <<>> THEN next = 0 ELSE next \in DOMAIN found
      BY <3>2, <3>3, <3>4
    <3>6. results' = found /\ index' = next /\ text' = t /\ searching' = TRUE /\ rows' = rows /\ used' = used
          /\ selected' = IF next = 0 THEN selected ELSE found[next]
      BY <2>3 DEF Type
    <3> HIDE DEF found, next, kept
    <3>7. next \in Nat /\ (next # 0 => found[next] \in Rows)
      BY <3>1, <3>5
    <3>8. TypeOK'
      BY <3>1, <3>6, <3>7 DEF TypeOK
    <3>9. Fresh'
      BY <3>6, ConstantTypes DEF Fresh, found
    <3>10. InRange'
      BY <3>5, <3>6 DEF InRange
    <3> QED BY <3>8, <3>9, <3>10
  <2>4. CASE Clear
    BY <2>4, FindNothing DEF Clear, TypeOK, Fresh, InRange
  <2>5. ASSUME NEW i \in DOMAIN results, GoTo(i) PROVE Inv'
    BY <2>5 DEF GoTo, TypeOK, Fresh, InRange
  <2>6. CASE Next_
    <3>1. (IF index < Len(results) THEN index + 1 ELSE 1) \in DOMAIN results
      BY <2>6 DEF Next_, TypeOK, InRange
    <3> QED BY <2>5, <2>6, <3>1 DEF Next_
  <2>7. CASE Previous
    <3>1. (IF index > 1 THEN index - 1 ELSE Len(results)) \in DOMAIN results
      BY <2>7 DEF Previous, TypeOK, InRange
    <3> QED BY <2>5, <2>7, <3>1 DEF Previous
  <2>8. ASSUME NEW row \in Children \cup {App}, Select(row) PROVE Inv'
    BY <2>8 DEF Select, TypeOK, Fresh, InRange, Rows
  <2>9. CASE UNCHANGED vars
    BY <2>9 DEF vars, TypeOK, Fresh, InRange
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>6, <2>7, <2>8, <2>9 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
