----------------------------- MODULE Placement -----------------------------
(***************************************************************************)
(* How a commit puts the children of one host parent in order.  The nodes  *)
(* are 1..count, in the order of the new tree.  React marks some of them   *)
(* as placed: the new ones and those that move.  It takes the placed nodes *)
(* from first to last, and inserts each before the next node that isn't    *)
(* placed, or at the end when there is none.                               *)
(***************************************************************************)
EXTENDS Integers

VARIABLES
    count,   \* how many children the new tree has
    here,    \* the nodes that are in the parent
    before,  \* the pairs <<u, v>> where the node u comes before the node v
    todo     \* the placed nodes that are not inserted yet

vars == <<count, here, before, todo>>

Nodes == 1..count
Stable == Nodes \ todo

(* `order` is a list of the nodes of `set`. *)
IsOrder(order, set) ==
    /\ order \subseteq set \X set
    /\ \A u \in set : <<u, u>> \notin order
    /\ \A u, v \in set : u # v => (<<u, v>> \in order <=> <<v, u>> \notin order)
    /\ \A u, v, w \in set : <<u, v>> \in order /\ <<v, w>> \in order => <<u, w>> \in order

(* What reconciliation gives the commit: whatever is new is placed, and the rest is in order. *)
IsWork ==
    /\ count \in Nat
    /\ here \in SUBSET Nodes
    /\ todo \in SUBSET Nodes
    /\ Nodes \ here \subseteq todo
    /\ before \in SUBSET (here \X here)
    /\ IsOrder(before, here)
    /\ \A u, v \in Stable : u < v => <<u, v>> \in before

Init == IsWork

Commit ==
    /\ todo = {}
    /\ count' \in Nat
    /\ here' \in SUBSET (1..count')
    /\ todo' \in SUBSET (1..count')
    /\ before' \in SUBSET (here' \X here')
    /\ IsWork'

(* `insertBefore`, which moves a node that is in the parent already. *)
InsertBefore(x, next) ==
    /\ here' = here \cup {x}
    /\ before' = {pair \in here' \X here' :
                    \/ pair \in before /\ pair[1] # x /\ pair[2] # x
                    \/ pair[2] = x /\ pair[1] # x /\ <<pair[1], next>> \in before
                    \/ pair[1] = x /\ pair[2] # x /\ (pair[2] = next \/ <<next, pair[2]>> \in before)}

AppendChild(x) ==
    /\ here' = here \cup {x}
    /\ before' = {pair \in here' \X here' :
                    \/ pair \in before /\ pair[1] # x /\ pair[2] # x
                    \/ pair[2] = x /\ pair[1] # x}

Place(x) ==
    /\ x \in todo
    /\ \A y \in todo : x <= y
    /\ todo' = todo \ {x}
    /\ count' = count
    /\ \/ \E next \in Stable :
              /\ x < next
              /\ \A y \in Stable : x < y => next <= y
              /\ InsertBefore(x, next)
       \/ /\ \A y \in Stable : y < x
          /\ AppendChild(x)

Next == Commit \/ \E x \in Nodes : Place(x)

Spec == Init /\ [][Next]_vars
FairSpec == Spec /\ WF_vars(\E x \in Nodes : Place(x))
-----------------------------------------------------------------------------
TypeOK ==
    /\ count \in Nat
    /\ here \subseteq Nodes
    /\ todo \subseteq Nodes
    /\ Nodes \ here \subseteq todo
    /\ IsOrder(before, here)

(* What isn't waiting to be placed is in the order of the new tree. *)
StableInOrder == \A u, v \in Stable : u < v => <<u, v>> \in before

(* After the commit the parent has the children of the new tree, in its order. *)
Placed == todo = {} => here = Nodes /\ before = {pair \in Nodes \X Nodes : pair[1] < pair[2]}

EndsPlaced == []<>(todo = {})
=============================================================================
