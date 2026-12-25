------------------------------ MODULE Dominator ------------------------------
(***************************************************************************)
(* A block dominates another one when every path from the entry to the     *)
(* other passes it. The compiler relies on it for more than one rule: a    *)
(* hook has to dominate the exit, and a value may be read before a branch  *)
(* when a block that dominates it read it. `dom` is what the compiler      *)
(* computes, and a run of the function is a walk of its control flow graph.*)
(***************************************************************************)
CONSTANTS Block, Entry

VARIABLES
    isCompiled,
    next,  \* the blocks that may run after each block
    dom,   \* the dominators of each block, with itself. Every block when it can't run
    at,    \* the block that runs
    seen   \* the blocks that ran

vars == <<isCompiled, next, dom, at, seen>>

(* A dominator of a block, other than itself, dominates each block before it. *)
IsDominance(d) ==
    /\ d[Entry] = {Entry}
    /\ \A p \in Block : \A n \in next[p] : d[n] \subseteq d[p] \cup {n}

Init ==
    /\ isCompiled = FALSE
    /\ next = [b \in Block |-> {}]
    /\ dom \in [Block -> SUBSET Block]
    /\ IsDominance(dom)
    /\ at = Entry
    /\ seen = {Entry}

(* The compiler gets a function. *)
Compile ==
    /\ ~isCompiled
    /\ isCompiled' = TRUE
    /\ next' \in [Block -> SUBSET Block]
    /\ dom' \in [Block -> SUBSET Block]
    /\ IsDominance(dom)'
    /\ UNCHANGED <<at, seen>>

Run ==
    /\ isCompiled
    /\ at' \in next[at]
    /\ seen' = seen \cup {at'}
    /\ UNCHANGED <<isCompiled, next, dom>>

Next == Compile \/ Run

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ isCompiled \in BOOLEAN
    /\ ~isCompiled => at = Entry /\ seen = {Entry}
    /\ next \in [Block -> SUBSET Block]
    /\ dom \in [Block -> SUBSET Block]
    /\ at \in Block
    /\ seen \subseteq Block

DominatorsRan == dom[at] \subseteq seen
=============================================================================
