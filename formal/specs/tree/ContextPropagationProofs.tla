---------------------- MODULE ContextPropagationProofs ----------------------
(* For any finite tree, any providers, readers and boundaries, and any values. *)
EXTENDS ContextPropagation, NaturalsInduction, TLAPS

ASSUME ConstantTypes ==
    Count \in Nat \ {0} /\ Value # {} /\ Provides \subseteq Node /\ Reads \subseteq Node

Inv == TypeOK /\ NeverStale /\ RemembersTheRest /\ OwesOnlyHidden

LEMMA DefaultIsAValue == Default \in Value
BY ConstantTypes DEF Default

LEMMA Smallest ==
    ASSUME NEW S \in SUBSET Nat, NEW some \in S
    PROVE  \E least \in S : \A other \in S : least <= other
<1> DEFINE P(n) == n \in S => \E least \in S : \A other \in S : least <= other
<1>1. ASSUME NEW n \in Nat, \A m \in 0..(n - 1) : P(m) PROVE P(n)
  <2> SUFFICES ASSUME n \in S, ~ \E least \in S : \A other \in S : least <= other PROVE FALSE
    OBVIOUS
  <2>1. PICK other \in S : ~(n <= other)
    OBVIOUS
  <2>2. other \in 0..(n - 1)
    BY <2>1
  <2> QED BY <1>1, <2>2
<1> HIDE DEF P
<1>2. \A n \in Nat : P(n)
  BY ONLY <1>1, GeneralNatInduction, IsaM("blast")
<1> QED BY <1>2 DEF P

LEMMA Largest ==
    ASSUME NEW bound \in Nat, NEW S \in SUBSET (0..bound), NEW some \in S
    PROVE  \E most \in S : \A other \in S : other <= most
<1> DEFINE Bounds == {n \in Nat : \A other \in S : other <= n}
<1>1. bound \in Bounds /\ Bounds \in SUBSET Nat
  OBVIOUS
<1>2. PICK least \in Bounds : \A other \in Bounds : least <= other
  BY <1>1, Smallest
<1>3. least \in S
  <2> SUFFICES ASSUME least \notin S PROVE FALSE
    OBVIOUS
  <2>1. \A other \in S : other <= least - 1
    OBVIOUS
  <2>2. least - 1 \in Nat
    BY <2>1
  <2>3. least - 1 \in Bounds
    BY <2>1, <2>2
  <2> QED BY <1>2, <2>2, <2>3
<1> QED BY <1>3

LEMMA HasParent ==
    ASSUME TypeOK, NEW node \in Node \ {1}
    PROVE  \E parent \in above[node] : \A other \in above[node] : other <= parent
<1>1. node \in Nat /\ 1 \in above[node]
  BY ConstantTypes DEF TypeOK, IsTree, Node
<1>2. above[node] \in SUBSET (0..node)
  BY <1>1 DEF TypeOK, IsTree, Node
<1> QED BY <1>1, <1>2, Largest

(* The heart of it: no component on the screen that has to render is missed. *)
LEMMA ReachesAllWork ==
    ASSUME TypeOK,
           NEW updated \in SUBSET Node, NEW changed \in SUBSET Node, NEW boundaries \in SUBSET Node,
           NEW visited \in SUBSET Node, NEW rendered \in SUBSET Node,
           \A node \in Node :
             node \in visited <=>
                 \/ node = 1
                 \/ \E parent \in visited \ boundaries :
                      /\ parent \in above[node]
                      /\ \A other \in above[node] : other <= parent
                      /\ parent \in rendered \/ FindsWork(parent, updated, changed),
           NEW node \in Node, above[node] \cap boundaries = {},
           node \in updated \cup owed \cup Affected(changed)
    PROVE  node \in visited
<1> DEFINE Path == above[node] \cup {node}
           P(n) == n \in Path => n \in visited
<1>0. /\ Path \subseteq Node
      /\ \A step \in Path : above[step] = {other \in above[node] : other < step}
  BY DEF TypeOK, IsTree
<1>1. ASSUME NEW n \in Nat, \A m \in 0..(n - 1) : P(m) PROVE P(n)
  <2> SUFFICES ASSUME n \in Path, n # 1 PROVE n \in visited
    BY <1>0
  <2>1. PICK parent \in above[n] : \A other \in above[n] : other <= parent
    BY <1>0, HasParent
  <2>2. parent \in above[node] /\ parent < n /\ parent \in Node /\ parent \in 0..(n - 1)
    BY <1>0, <2>1, ConstantTypes DEF Node
  <2>3. parent \in visited \ boundaries
    <3>1. P(parent)
      BY <1>1, <2>2
    <3> QED BY <2>2, <3>1
  <2>4. FindsWork(parent, updated, changed)
    <3>1. CASE node \in updated \cup owed
      BY <2>2, <3>1 DEF FindsWork
    <3>2. CASE node \in Affected(changed)
      <4> DEFINE Found == {step \in Path : parent \in above[step] /\ step \in Affected(changed)}
      <4>1. node \in Found /\ Found \in SUBSET Nat
        BY <1>0, <2>2, <3>2, ConstantTypes DEF Node
      <4>2. PICK first \in Found : \A other \in Found : first <= other
        BY <4>1, Smallest
      <4>3. ASSUME NEW between \in above[first], parent \in above[between]
            PROVE  between \notin Affected(changed)
        <5>1. between \in Path /\ between < first
          BY <1>0, <4>2
        <5>2. between \in Nat /\ first \in Nat
          BY <1>0, <4>1, <5>1, ConstantTypes DEF Node
        <5> QED BY <4>2, <4>3, <5>1, <5>2
      <4>4. first \in Node
        BY <1>0
      <4> QED BY <4>2, <4>3, <4>4 DEF FindsWork
    <3> QED BY <3>1, <3>2
  <2>5. n \in Node
    BY <1>0
  <2> QED BY <2>1, <2>3, <2>4, <2>5
<1> HIDE DEF P
<1>2. \A n \in Nat : P(n)
  BY ONLY <1>1, GeneralNatInduction, IsaM("blast")
<1>3. node \in Nat
  BY ConstantTypes DEF Node
<1> QED BY <1>2, <1>3 DEF P

LEMMA HasNearest ==
    ASSUME TypeOK, NEW node \in Node, above[node] \cap Provides # {}
    PROVE  \E provider \in Node : IsNearest(provider, node)
<1>1. node \in Nat /\ above[node] \cap Provides \in SUBSET (0..node)
  BY ConstantTypes DEF TypeOK, IsTree, Node
<1>2. PICK most \in above[node] \cap Provides :
             \A other \in above[node] \cap Provides : other <= most
  BY <1>1, Largest
<1> QED BY <1>2 DEF TypeOK, IsNearest

LEMMA StaysCurrent ==
    ASSUME TypeOK, NEW node \in Reads, NEW shown, IsCurrent(shown, node, value),
           value' \in [Node -> Value],
           node \notin Affected({other \in Node : value'[other] # value[other]})
    PROVE  IsCurrent(shown, node, value')
BY ConstantTypes DEF TypeOK, IsCurrent, IsNearest, Affected

LEMMA CommitStep ==
    ASSUME Inv, NEW updated \in SUBSET Node, Commit(updated)
    PROVE  Inv'
<1> DEFINE changed == {node \in Node : value'[node] # value[node]}
<1>1. PICK visited \in SUBSET Node, rendered \in SUBSET Node, marks \in SUBSET Node :
        /\ IsRender(visited, rendered, updated, changed)
        /\ seen' \in [Node -> Value]
        /\ \A node \in Node :
             IF node \in rendered \cap Reads THEN IsCurrent(seen'[node], node, value')
             ELSE seen'[node] = seen[node]
        /\ \A node \in marks : IsCurrent(seen'[node], node, value')
        /\ owed' = ((owed \cup Affected(changed)) \ rendered) \ marks
  BY DEF Commit
<1>2. value' \in [Node -> Value] /\ hidden' \in SUBSET Node /\ UNCHANGED above
  BY DEF Commit
<1>3. TypeOK'
  BY <1>1, <1>2, ConstantTypes DEF Inv, TypeOK, IsTree, Affected
<1>4. ASSUME NEW node \in Node, ~IsHidden(node, hidden'),
             node \in updated \cup owed \cup Affected(changed)
      PROVE  node \in rendered
  <2>1. above[node] \cap hidden' = {}
    BY <1>4 DEF IsHidden
  <2>2. TypeOK /\ changed \in SUBSET Node
    BY DEF Inv
  <2>3. \A other \in Node :
          other \in visited <=>
              \/ other = 1
              \/ \E parent \in visited \ hidden' :
                   /\ parent \in above[other]
                   /\ \A third \in above[other] : third <= parent
                   /\ parent \in rendered \/ FindsWork(parent, updated, changed)
    BY <1>1 DEF IsRender
  <2> HIDE DEF changed
  <2>4. node \in visited
    BY <1>1, <1>2, <1>4, <2>1, <2>2, <2>3, ReachesAllWork
  <2> QED BY <1>1, <1>4, <2>4 DEF IsRender
<1>5. ASSUME NEW node \in Reads
      PROVE  \/ IsCurrent(seen'[node], node, value')
             \/ node \in owed' /\ IsHidden(node, hidden')
  <2>1. node \in Node
    BY ConstantTypes
  <2>2. CASE node \in rendered
    BY <1>1, <2>1, <2>2
  <2>3. CASE node \notin rendered /\ node \in owed \cup Affected(changed)
    BY <1>1, <1>4, <2>1, <2>3
  <2>4. CASE node \notin rendered /\ node \notin owed \cup Affected(changed)
    <3>1. IsCurrent(seen[node], node, value)
      BY <2>4 DEF Inv, RemembersTheRest
    <3>2. IsCurrent(seen[node], node, value')
      BY <1>2, <2>4, <3>1, StaysCurrent DEF Inv
    <3> QED BY <1>1, <2>1, <2>4, <3>2
  <2> QED BY <2>2, <2>3, <2>4
<1>6. NeverStale' /\ RemembersTheRest'
  BY <1>2, <1>5 DEF NeverStale, RemembersTheRest, IsHidden, IsCurrent, IsNearest
<1>7. OwesOnlyHidden'
  <2> SUFFICES ASSUME NEW node \in owed' PROVE IsHidden(node, hidden')
    BY <1>2 DEF OwesOnlyHidden, IsHidden
  <2>1. node \in Node /\ node \in owed \cup Affected(changed) /\ node \notin rendered
    BY <1>1, ConstantTypes DEF Inv, TypeOK, Affected
  <2> QED BY <1>4, <2>1
<1> QED BY <1>3, <1>6, <1>7 DEF Inv

LEMMA PrerenderStep ==
    ASSUME Inv, NEW nodes \in SUBSET Node, Prerender(nodes)
    PROVE  Inv'
<1> DEFINE changed == {node \in Node : value'[node] # value[node]}
<1>1. PICK marks \in SUBSET Node :
        /\ \A node \in marks : IsCurrent(seen'[node], node, value')
        /\ owed' = ((owed \cup Affected(changed)) \ nodes) \ marks
  BY DEF Prerender
<1>2. /\ value' \in [Node -> Value] /\ seen' \in [Node -> Value]
      /\ hidden' \in SUBSET Node /\ above' = above
      /\ changed \subseteq nodes
      /\ \A node \in Node :
           IF node \in nodes \cap Reads THEN IsCurrent(seen'[node], node, value')
           ELSE seen'[node] = seen[node]
  BY DEF Prerender
<1>3. TypeOK'
  BY <1>1, <1>2, ConstantTypes DEF Inv, TypeOK, IsTree, Affected
(* The outermost boundary that hides a component is not hidden, so it stays as it is. *)
<1>8. ASSUME NEW node \in Node, IsHidden(node, hidden) PROVE IsHidden(node, hidden')
  <2>1. above[node] \cap hidden \in SUBSET Nat /\ above[node] \subseteq Node
    BY ConstantTypes DEF Inv, TypeOK, Node
  <2>2. PICK least \in above[node] \cap hidden :
          \A next \in above[node] \cap hidden : least <= next
    BY <1>8, <2>1, Smallest DEF IsHidden
  <2>3. above[least] = {next \in above[node] : next < least} /\ least \in Node
    BY <2>1, <2>2 DEF Inv, TypeOK, IsTree
  <2>4. ASSUME NEW next \in above[least] \cap hidden PROVE FALSE
    <3>1. next \in above[node] \cap hidden /\ next < least /\ least <= next
      BY <2>2, <2>3
    <3>2. next \in Nat /\ least \in Nat
      BY <2>1, <2>2, <3>1
    <3> QED BY <3>1, <3>2
  <2>5. least \notin nodes
    BY <2>4 DEF Prerender, IsHidden
  <2>6. least \in hidden'
    BY <2>2, <2>3, <2>5 DEF Prerender
  <2> QED BY <2>2, <2>6 DEF IsHidden
<1>4. \A node \in Affected(changed) : IsHidden(node, hidden)
  <2> SUFFICES ASSUME NEW node \in Affected(changed) PROVE IsHidden(node, hidden)
    OBVIOUS
  <2>1. PICK provider \in above[node] : provider \in nodes
    BY <1>2 DEF Affected
  <2>2. node \in Node /\ provider \in Node /\ above[provider] \subseteq above[node]
    BY <2>1, ConstantTypes DEF Inv, TypeOK, IsTree, Affected
  <2>3. IsHidden(provider, hidden)
    BY <2>1 DEF Prerender
  <2> QED BY <2>2, <2>3 DEF IsHidden
<1>5. ASSUME NEW node \in Reads
      PROVE  \/ IsCurrent(seen'[node], node, value')
             \/ node \in owed' /\ IsHidden(node, hidden)
  <2>1. node \in Node
    BY ConstantTypes
  <2>2. CASE node \in nodes
    BY <1>2, <2>1, <2>2
  <2>3. CASE node \notin nodes /\ node \in owed \cup Affected(changed)
    BY <1>1, <1>4, <2>3 DEF Inv, OwesOnlyHidden
  <2>4. CASE node \notin nodes /\ node \notin owed \cup Affected(changed)
    <3>1. IsCurrent(seen[node], node, value)
      BY <2>4 DEF Inv, RemembersTheRest
    <3>2. IsCurrent(seen[node], node, value')
      BY <1>2, <2>4, <3>1, StaysCurrent DEF Inv
    <3> QED BY <1>2, <2>1, <2>4, <3>2
  <2> QED BY <2>2, <2>3, <2>4
<1>6. NeverStale' /\ RemembersTheRest'
  <2>1. ASSUME NEW node \in Reads, ~IsHidden(node, hidden)' PROVE IsCurrent(seen[node], node, value)'
    <3>1. ~IsHidden(node, hidden)
      BY <1>2, <1>8, <2>1, ConstantTypes DEF IsHidden
    <3> QED BY <1>2, <1>5, <3>1 DEF IsCurrent, IsNearest
  <2>2. ASSUME NEW node \in Reads PROVE node \in owed' \/ IsCurrent(seen[node], node, value)'
    BY <1>2, <1>5 DEF IsCurrent, IsNearest
  <2> QED BY <2>1, <2>2 DEF NeverStale, RemembersTheRest
<1>7. OwesOnlyHidden'
  <2> SUFFICES ASSUME NEW node \in owed' PROVE IsHidden(node, hidden)'
    BY DEF OwesOnlyHidden
  <2>1. node \in Node /\ IsHidden(node, hidden)
    BY <1>1, <1>4, ConstantTypes DEF Inv, TypeOK, OwesOnlyHidden, Affected
  <2> QED BY <1>2, <1>8, <2>1 DEF IsHidden
<1> QED BY <1>3, <1>6, <1>7 DEF Inv

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  <2> SUFFICES ASSUME Init PROVE Inv
    OBVIOUS
  <2>1. TypeOK
    BY DefaultIsAValue DEF Init, TypeOK
  <2>2. \A node \in Reads : IsCurrent(seen[node], node, value)
    BY <2>1, HasNearest, ConstantTypes DEF Init, IsCurrent
  <2> QED BY <2>1, <2>2 DEF Init, Inv, NeverStale, RemembersTheRest, OwesOnlyHidden
<1>2. Inv /\ UNCHANGED vars => Inv'
  BY DEF vars, Inv, TypeOK, NeverStale, RemembersTheRest, OwesOnlyHidden, IsHidden, IsCurrent,
     IsNearest, IsTree
<1>3. Inv /\ [Next]_vars => Inv'
  BY <1>2, CommitStep, PrerenderStep DEF Next
<1> QED BY <1>1, <1>3, PTL DEF Spec
=============================================================================
