-------------------------- MODULE DisjointSetProofs --------------------------
EXTENDS DisjointSet, TLAPS

Inv == TypeOK /\ LeaderLeadsItself

LEMMA MergedKnown ==
    ASSUME Inv, NEW items \in SUBSET Item, Union(items)
    PROVE  /\ Merged(items) \subseteq known'
           /\ known' \subseteq Item
           /\ \A i \in known : i \in Merged(items) <=> leader[i] \in Merged(items)
  BY DEF Inv, TypeOK, LeaderLeadsItself, Union, Merged

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, LeaderLeadsItself
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW items \in SUBSET Item, Union(items) PROVE Inv'
    <3>1. PICK l \in Merged(items) :
            leader' = [i \in known' |-> IF i \in Merged(items) THEN l ELSE leader[i]]
      BY <2>1 DEF Union
    <3>2. Merged(items) \subseteq known' /\ known' \subseteq Item
      BY <2>1, MergedKnown
    <3>3. \A i \in known : i \in Merged(items) <=> leader[i] \in Merged(items)
      BY <2>1, MergedKnown
    <3>4. known' = known \cup items /\ items \subseteq Merged(items)
      BY <2>1 DEF Union, Merged
    <3>5. \A i \in known' : i \notin Merged(items) => i \in known
      BY <3>4
    <3>6. leader' \in [known' -> known']
      BY <3>1, <3>2, <3>4, <3>5 DEF Inv, TypeOK
    <3>7. \A i \in known' : leader'[leader'[i]] = leader'[i]
      BY <3>1, <3>2, <3>3, <3>4, <3>5, <3>6 DEF Inv, TypeOK, LeaderLeadsItself
    <3> QED BY <3>2, <3>6, <3>7 DEF Inv, TypeOK, LeaderLeadsItself
  <2>2. CASE UNCHANGED vars
    BY <2>2 DEF Inv, TypeOK, LeaderLeadsItself, vars
  <2> QED BY <2>1, <2>2 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM NeverSplits == Spec => Grows
<1>1. Inv /\ [Next]_vars => [\A i, j \in known : leader[i] = leader[j] => leader'[i] = leader'[j]]_vars
  <2> SUFFICES ASSUME Inv, NEW items \in SUBSET Item, Union(items),
                      NEW i \in known, NEW j \in known, leader[i] = leader[j]
               PROVE  leader'[i] = leader'[j]
    BY DEF Next
  <2>1. i \in Merged(items) <=> j \in Merged(items)
    BY MergedKnown
  <2> QED BY <2>1 DEF Union
<1> QED BY <1>1, Safety, PTL DEF Spec, Grows
=============================================================================
