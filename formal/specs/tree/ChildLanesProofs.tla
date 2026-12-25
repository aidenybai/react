-------------------------- MODULE ChildLanesProofs --------------------------
(* For any finite tree and any number of events. *)
EXTENDS ChildLanes, NaturalsInduction, TLAPS

ASSUME CountType == Count \in Nat \ {0}

Inv == TypeOK /\ Covers /\ NothingIsLost /\ ShowsOnce /\ NeverTears

LEMMA ParentIsNode ==
    ASSUME parent \in Tree, NEW node \in Node \ {1}
    PROVE  parent[node] \in Node /\ parent[node] < node
BY CountType DEF Tree, Node

LEMMA Initial == Init => Inv
BY CountType DEF Init, Inv, TypeOK, Covers, NothingIsLost, ShowsOnce, NeverTears, Tree, Node

LEMMA DispatchStep ==
    ASSUME Inv, NEW event \in Event, NEW nodes \in SUBSET Node, Dispatch(event, nodes)
    PROVE  Inv'
<1>1. PICK path \in SUBSET Node :
         /\ IsPath(path, nodes)
         /\ below' = [node \in Node |->
                         IF node \in path THEN below[node] \cup {event} ELSE below[node]]
  BY DEF Dispatch
<1>2. TypeOK'
  BY <1>1 DEF Inv, TypeOK, Dispatch
<1>3. Covers'
  <2> SUFFICES ASSUME NEW child \in Node \ {1}, NEW other \in own'[child] \cup below'[child]
               PROVE  other \in below'[parent[child]]
    BY DEF Covers, Dispatch
  <2>1. parent[child] \in Node
    BY ParentIsNode DEF Inv, TypeOK
  <2>2. CASE other \in own[child] \cup below[child]
    BY <1>1, <2>1, <2>2 DEF Inv, Covers, TypeOK
  <2>3. CASE other \notin own[child] \cup below[child]
    <3>1. other = event /\ (child \in nodes \/ child \in path)
      BY <1>1, <2>3 DEF Inv, TypeOK, Dispatch
    <3>2. parent[child] \in path
      BY <1>1, <2>1, <3>1 DEF IsPath, Children
    <3> QED BY <1>1, <2>1, <3>1, <3>2 DEF Inv, TypeOK
  <2> QED BY <2>2, <2>3
<1>4. NothingIsLost' /\ ShowsOnce' /\ NeverTears'
  BY DEF Inv, TypeOK, NothingIsLost, ShowsOnce, NeverTears, Dispatch
<1> QED BY <1>2, <1>3, <1>4 DEF Inv

(* The heart of it: the render reaches each component that has work in it. *)
LEMMA VisitsAllWork ==
    ASSUME TypeOK, Covers, NEW events \in SUBSET Event, NEW visited, IsVisited(visited, events),
           NEW node \in Node, (own[node] \cup below[node]) \cap events # {}
    PROVE  node \in visited
<1> DEFINE P(n) == n \in Node /\ (own[n] \cup below[n]) \cap events # {} => n \in visited
<1>1. ASSUME NEW n \in Nat, \A m \in 0..(n - 1) : P(m) PROVE P(n)
  <2> SUFFICES ASSUME n \in Node, (own[n] \cup below[n]) \cap events # {}
               PROVE  n \in visited
    OBVIOUS
  <2>1. CASE n = 1
    BY <2>1 DEF IsVisited
  <2>2. CASE n # 1
    <3>0. n \in Nat /\ n \in Node \ {1}
      BY <2>2
    <3>1. parent[n] \in Node /\ parent[n] < n
      BY <3>0, ParentIsNode DEF TypeOK
    <3>2. below[parent[n]] \cap events # {}
      BY <3>0 DEF Covers
    <3>3. parent[n] \in 0..(n - 1)
      BY <3>1 DEF Node
    <3>4. parent[n] \in visited
      <4>1. P(parent[n])
        BY <1>1, <3>3
      <4> QED BY <3>1, <3>2, <4>1
    <3> QED BY <3>2, <3>4 DEF IsVisited
  <2> QED BY <2>1, <2>2
<1> HIDE DEF P
<1>2. \A n \in Nat : P(n)
  BY <1>1, GeneralNatInduction, IsaM("blast")
<1> QED BY <1>2 DEF P, Node

LEMMA CommitStep ==
    ASSUME Inv, NEW events \in SUBSET Event, Commit(events)
    PROVE  Inv'
<1>1. PICK visited \in SUBSET Node :
         /\ IsVisited(visited, events)
         /\ own' = [node \in Node |->
                       IF node \in visited THEN own[node] \ events ELSE own[node]]
         /\ shown' = [node \in Node |->
                         IF node \in visited THEN shown[node] \cup (own[node] \cap events)
                         ELSE shown[node]]
         /\ below' \in [Node -> SUBSET Event]
         /\ \A node \in Node :
              below'[node] =
                IF node \in visited /\ below[node] \cap events # {}
                THEN {event \in Event : \E child \in Children(node) :
                                          event \in own'[child] \cup below'[child]}
                ELSE below[node]
  BY DEF Commit
<1>2. TypeOK'
  BY <1>1 DEF Inv, TypeOK, Commit
<1>3. \A node \in Node : own'[node] = own[node] \ events
                         /\ shown'[node] = shown[node] \cup (own[node] \cap events)
  BY <1>1, VisitsAllWork DEF Inv, TypeOK
<1>4. Covers'
  <2> SUFFICES ASSUME NEW child \in Node \ {1}, NEW event \in own'[child] \cup below'[child]
               PROVE  event \in below'[parent[child]]
    BY DEF Covers, Commit
  <2>1. parent[child] \in Node /\ event \in Event
    BY <1>2, ParentIsNode DEF Inv, TypeOK
  <2>2. CASE parent[child] \in visited /\ below[parent[child]] \cap events # {}
    BY <1>1, <2>1, <2>2 DEF Children
  <2>3. CASE ~(parent[child] \in visited /\ below[parent[child]] \cap events # {})
    <3>1. child \notin visited /\ below'[parent[child]] = below[parent[child]]
      BY <1>1, <2>1, <2>3 DEF IsVisited
    <3>2. own'[child] = own[child] /\ below'[child] = below[child]
      BY <1>1, <3>1
    <3> QED BY <3>1, <3>2 DEF Inv, Covers
  <2> QED BY <2>2, <2>3
<1>5. NothingIsLost' /\ ShowsOnce'
  BY <1>3 DEF Inv, TypeOK, NothingIsLost, ShowsOnce, Commit
<1>6. NeverTears'
  <2> SUFFICES ASSUME NEW event \in Event
               PROVE  \/ \A node \in sent[event] : event \in shown'[node]
                      \/ \A node \in sent[event] : event \notin shown'[node]
    BY DEF NeverTears, Commit
  <2>1. sent[event] \subseteq Node
    BY DEF Inv, TypeOK
  <2>2. CASE event \in events
    BY <1>3, <2>1, <2>2 DEF Inv, NothingIsLost
  <2>3. CASE event \notin events
    BY <1>3, <2>1, <2>3 DEF Inv, NeverTears
  <2> QED BY <2>2, <2>3
<1> QED BY <1>2, <1>4, <1>5, <1>6 DEF Inv

THEOREM Safety == Spec => []Inv
<1>1. Inv /\ UNCHANGED vars => Inv'
  BY DEF vars, Inv, TypeOK, Covers, NothingIsLost, ShowsOnce, NeverTears, Tree
<1>2. Inv /\ [Next]_vars => Inv'
  BY <1>1, DispatchStep, CommitStep DEF Next
<1> QED BY Initial, <1>2, PTL DEF Spec
=============================================================================
