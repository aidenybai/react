-------------------------- MODULE PlacementProofs --------------------------
EXTENDS Placement, TLAPS

Inv == TypeOK /\ StableInOrder

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, IsWork, Inv, TypeOK, StableInOrder
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE Commit
    BY <2>1 DEF Commit, IsWork, Inv, TypeOK, StableInOrder, Stable, Nodes, IsOrder
  <2>2. ASSUME NEW x \in Nodes, Place(x) PROVE Inv'
    <3>1. /\ x \in Nat
          /\ Nodes' = Nodes /\ Nodes \subseteq Nat
          /\ here \subseteq Nodes /\ todo \subseteq Nodes
          /\ here' = here \cup {x}
          /\ Stable' = Stable \cup {x}
          /\ x \notin Stable
          /\ Stable \subseteq here
      BY <2>2 DEF Place, InsertBefore, AppendChild, Inv, TypeOK, Nodes, Stable
    <3>2. CASE \A y \in Stable : y < x
      <4>1. AppendChild(x)
        BY <2>2, <3>2, <3>1 DEF Place
      <4>2. IsOrder(before', here')
        BY <4>1, <3>1 DEF AppendChild, Inv, TypeOK, IsOrder
      <4>3. StableInOrder'
        BY <4>1, <3>1, <3>2 DEF AppendChild, Inv, StableInOrder
      <4> QED BY <2>2, <3>1, <4>2, <4>3 DEF Place, Inv, TypeOK
    <3>3. ASSUME NEW next \in Stable, x < next, \A y \in Stable : x < y => next <= y,
                 InsertBefore(x, next)
          PROVE Inv'
      <4>1. IsOrder(before', here')
        BY <3>1, <3>3 DEF InsertBefore, Inv, TypeOK, IsOrder
      <4>2. ASSUME NEW u \in Stable', NEW v \in Stable', u < v PROVE <<u, v>> \in before'
        <5>1. CASE u # x /\ v # x
          BY <3>1, <3>3, <4>2, <5>1 DEF InsertBefore, Inv, StableInOrder
        <5>2. CASE v = x
          <6>1. u < next /\ u \in Stable /\ next \in Nat
            BY <3>1, <3>3, <4>2, <5>2
          <6>2. <<u, next>> \in before
            BY <6>1 DEF Inv, StableInOrder
          <6> QED BY <3>1, <3>3, <4>2, <5>2, <6>1, <6>2 DEF InsertBefore
        <5>3. CASE u = x
          <6>1. v \in Stable /\ next <= v /\ next \in Nat /\ v \in Nat
            BY <3>1, <3>3, <4>2, <5>3
          <6>2. v = next \/ <<next, v>> \in before
            BY <6>1 DEF Inv, StableInOrder
          <6> QED BY <3>1, <3>3, <4>2, <5>3, <6>1, <6>2 DEF InsertBefore
        <5> QED BY <5>1, <5>2, <5>3
      <4> QED BY <2>2, <3>1, <4>1, <4>2 DEF Place, Inv, TypeOK, StableInOrder
    <3> QED BY <2>2, <3>2, <3>3 DEF Place
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars, Inv, TypeOK, StableInOrder, Stable, Nodes
  <2> QED BY <2>1, <2>2, <2>3 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Correct == Spec => []Placed
<1>1. Inv => Placed
  <2> SUFFICES ASSUME Inv, todo = {}
               PROVE here = Nodes /\ before = {pair \in Nodes \X Nodes : pair[1] < pair[2]}
    BY DEF Placed
  <2>1. here = Nodes /\ Stable = Nodes /\ Nodes \subseteq Nat
    BY DEF Inv, TypeOK, Stable, Nodes
  <2>2. \A u, v \in Nodes : <<u, v>> \in before <=> u < v
    <3> SUFFICES ASSUME NEW u \in Nodes, NEW v \in Nodes PROVE <<u, v>> \in before <=> u < v
      OBVIOUS
    <3>1. u \in Nat /\ v \in Nat
      BY <2>1
    <3>2. CASE u < v
      BY <2>1, <3>2 DEF Inv, StableInOrder
    <3>3. CASE u = v
      BY <2>1, <3>1, <3>3 DEF Inv, TypeOK, IsOrder
    <3>4. CASE v < u
      BY <2>1, <3>1, <3>4 DEF Inv, TypeOK, StableInOrder, IsOrder
    <3> QED BY <3>1, <3>2, <3>3, <3>4
  <2>3. before \subseteq Nodes \X Nodes
    BY <2>1 DEF Inv, TypeOK, IsOrder
  <2> QED BY <2>1, <2>2, <2>3
<1> QED BY <1>1, Safety, PTL
=============================================================================
