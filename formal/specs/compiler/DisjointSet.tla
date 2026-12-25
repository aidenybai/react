----------------------------- MODULE DisjointSet -----------------------------
(***************************************************************************)
(* The sets of identifiers that the compiler groups into one reactive      *)
(* scope. `union` merges every set that has one of its items, and `find`   *)
(* names one item of a set, the same for all of them until the next union. *)
(***************************************************************************)
EXTENDS Naturals, FiniteSets

CONSTANT Item

VARIABLES
    known,   \* the items that a union had
    leader   \* what `find` returns for each of them

vars == <<known, leader>>

Init ==
    /\ known = {}
    /\ leader = [i \in {} |-> i]

(* The items of the sets that `items` touches, with `items` themselves. *)
Merged(items) == items \cup {i \in known : \E j \in items \cap known : leader[i] = leader[j]}

Union(items) ==
    /\ items # {}
    /\ known' = known \cup items
    /\ \E l \in Merged(items) :
        leader' = [i \in known' |-> IF i \in Merged(items) THEN l ELSE leader[i]]

Next == \E items \in SUBSET Item : Union(items)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ known \subseteq Item
    /\ leader \in [known -> known]

(* The leader of a set is in the set, so two sets never share one. *)
LeaderLeadsItself == \A i \in known : leader[leader[i]] = leader[i]

Together(i, j) == i \in known /\ j \in known /\ leader[i] = leader[j]

(* What a union put together stays together. *)
Grows == [][\A i, j \in known : leader[i] = leader[j] => leader'[i] = leader'[j]]_vars
=============================================================================
