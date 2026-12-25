-------------------------- MODULE FabricNodesProofs --------------------------
EXTENDS FabricNodes, TLAPS

Inv == TypeOK /\ NoCycle /\ SealedTogether /\ ScreenIsTree

LEMMA MakeKeeps ==
  ASSUME Inv, NEW node \in Node, Make(node), \A k \in node.kids : k \in Ids
  PROVE Inv' /\ sealed' = sealed /\ \A n \in sealed : nodes'[n] = nodes[n]
<1>1. count + 1 \in Nat /\ count + 1 \notin Ids /\ Ids' = Ids \cup {count + 1}
  BY DEF Inv, TypeOK, Ids, Make
<1>2. /\ \A n \in Ids : nodes'[n] = nodes[n]
      /\ nodes'[count + 1] = node
      /\ nodes' \in [Ids' -> Node]
  BY <1>1 DEF Inv, TypeOK, Ids, Make
<1>3. TypeOK'
  BY <1>1, <1>2 DEF Inv, TypeOK, Make
<1>4. NoCycle'
  <2>1. \A n \in Ids' : nodes'[n].kids \subseteq Ids'
    BY <1>1, <1>2 DEF Inv, NoCycle, Node
  <2>2. ASSUME NEW set \in SUBSET Ids', set # {}
        PROVE \E n \in set : nodes'[n].kids \cap set = {}
    <3>1. CASE set = {count + 1}
      BY <1>1, <1>2, <3>1 DEF Node
    <3>2. CASE set # {count + 1}
      <4>1. set \ {count + 1} \in SUBSET Ids /\ set \ {count + 1} # {}
        BY <1>1, <2>2, <3>2
      <4>2. PICK n \in set \ {count + 1} : nodes[n].kids \cap (set \ {count + 1}) = {}
        BY <4>1 DEF Inv, NoCycle
      <4>3. n \in Ids /\ nodes[n].kids \subseteq Ids
        BY <4>1 DEF Inv, NoCycle
      <4> QED BY <1>1, <1>2, <4>2, <4>3
    <3> QED BY <3>1, <3>2
  <2> QED BY <2>1, <2>2 DEF NoCycle
<1>5. \A n \in sealed : nodes'[n] = nodes[n]
  BY <1>2 DEF Inv, TypeOK
<1>6. SealedTogether'
  BY <1>5 DEF Inv, SealedTogether, Make
<1>7. ScreenIsTree'
  BY <1>5 DEF Inv, TypeOK, ScreenIsTree, IsTree, Make
<1> QED BY <1>3, <1>4, <1>5, <1>6, <1>7 DEF Inv, Make

LEMMA Step ==
  Inv /\ [Next]_vars =>
    Inv' /\ [sealed \subseteq sealed' /\ \A n \in sealed : nodes'[n] = nodes[n]]_vars
<1> SUFFICES ASSUME Inv, [Next]_vars
             PROVE Inv' /\ sealed \subseteq sealed' /\ \A n \in sealed : nodes'[n] = nodes[n]
  OBVIOUS
<1>1. ASSUME NEW tag \in Tags, NEW look \in Looks, Create(tag, look)
      PROVE Inv' /\ sealed \subseteq sealed' /\ \A n \in sealed : nodes'[n] = nodes[n]
  <2>1. [tag |-> tag, look |-> look, kids |-> {}] \in Node
    BY DEF Node
  <2> QED BY <1>1, <2>1, MakeKeeps DEF Create
<1>2. ASSUME NEW n \in Ids, NEW look \in Looks, NEW kids \in {{}, nodes[n].kids}, Clone(n, look, kids)
      PROVE Inv' /\ sealed \subseteq sealed' /\ \A m \in sealed : nodes'[m] = nodes[m]
  <2>1. nodes[n] \in Node
    BY DEF Inv, TypeOK
  <2>2. [tag |-> nodes[n].tag, look |-> look, kids |-> kids] \in Node
    BY <2>1 DEF Node
  <2>3. \A k \in kids : k \in Ids
    BY DEF Inv, NoCycle
  <2> QED BY <1>2, <2>2, <2>3, MakeKeeps DEF Clone
<1>3. ASSUME NEW p \in Ids, NEW n \in Ids, Append(p, n)
      PROVE Inv' /\ sealed \subseteq sealed' /\ \A m \in sealed : nodes'[m] = nodes[m]
  <2>1. nodes[p] \in Node /\ n \in Nat
    BY DEF Inv, TypeOK, Ids
  <2>2. /\ \A m \in Ids : m # p => nodes'[m] = nodes[m]
        /\ nodes'[p].kids = nodes[p].kids \cup {n}
        /\ nodes'[p] \in Node
        /\ nodes' \in [Ids -> Node]
    BY <1>3, <2>1 DEF Append, Inv, TypeOK, Node
  <2>3. \A m \in sealed : nodes'[m] = nodes[m]
    BY <1>3, <2>2 DEF Append, Inv, TypeOK
  <2>4. TypeOK'
    BY <1>3, <2>2 DEF Append, Inv, TypeOK, Ids
  <2>5. NoCycle'
    <3>1. Ids' = Ids
      BY <1>3 DEF Append, Ids
    <3>2. \A m \in Ids : nodes'[m].kids \subseteq Ids
      BY <2>2 DEF Inv, NoCycle
    <3>3. ASSUME NEW set \in SUBSET Ids, set # {}
          PROVE \E m \in set : nodes'[m].kids \cap set = {}
      <4>1. CASE p \notin set
        BY <2>2, <3>3, <4>1 DEF Inv, NoCycle
      <4>2. CASE set = {p}
        BY <1>3, <2>2, <4>2 DEF Append
      <4>3. CASE p \in set /\ set # {p}
        <5>1. set \ {p} \in SUBSET Ids /\ set \ {p} # {}
          BY <4>3
        <5>2. PICK m \in set \ {p} : nodes[m].kids \cap (set \ {p}) = {}
          BY <5>1 DEF Inv, NoCycle
        <5>3. m \in Ids /\ m # p /\ p \notin nodes[m].kids
          BY <1>3, <5>1 DEF Append
        <5> QED BY <2>2, <5>2, <5>3
      <4> QED BY <4>1, <4>2, <4>3
    <3> QED BY <3>1, <3>2, <3>3 DEF NoCycle
  <2>6. SealedTogether'
    BY <1>3, <2>3 DEF Append, Inv, SealedTogether
  <2>7. ScreenIsTree'
    BY <1>3, <2>3 DEF Append, Inv, TypeOK, ScreenIsTree, IsTree
  <2> QED BY <1>3, <2>3, <2>4, <2>5, <2>6, <2>7 DEF Append, Inv
<1>4. ASSUME NEW top \in SUBSET Ids, NEW set, Complete(top, set)
      PROVE Inv' /\ sealed \subseteq sealed' /\ \A m \in sealed : nodes'[m] = nodes[m]
  <2>0. TypeOK'
    BY <1>4 DEF Complete, Inv, TypeOK, IsTree, Ids
  <2>1. NoCycle'
    BY <1>4 DEF Complete, Inv, NoCycle, Ids
  <2>2. SealedTogether'
    BY <1>4 DEF Complete, Inv, SealedTogether, IsTree
  <2>3. ScreenIsTree'
    BY <1>4 DEF Complete, ScreenIsTree, IsTree
  <2> QED BY <1>4, <2>0, <2>1, <2>2, <2>3 DEF Complete, Inv
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars, Inv, TypeOK, NoCycle, SealedTogether, ScreenIsTree, IsTree, Ids
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, NoCycle, SealedTogether, ScreenIsTree, IsTree, Ids
<1> QED BY <1>1, Step, PTL DEF Spec

THEOREM OldTrees == Spec => KeepsOldTrees
  BY Safety, Step, PTL DEF Spec, KeepsOldTrees
=============================================================================
