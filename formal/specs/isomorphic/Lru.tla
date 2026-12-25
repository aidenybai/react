-------------------------------- MODULE Lru --------------------------------
(***************************************************************************)
(* The list of `react-cache`, from the entry that was used last to the one  *)
(* that wasn't used for the longest time.  A clean-up, which an access      *)
(* schedules when there are too many entries, deletes from the end.         *)
(***************************************************************************)
EXTENDS Integers, Sequences

CONSTANTS Limits, Limit  \* the sizes that the cache may have, and how many entries there are

ASSUME Types == Limits \subseteq Nat /\ Limit \in Nat

VARIABLES
    order,     \* the entries in the cache, the last used first
    made,      \* how many entries there were
    gone,      \* the entries that were deleted
    limit,     \* how many entries the cache may keep
    scheduled  \* whether a clean-up is on its way

vars == <<order, made, gone, limit, scheduled>>

Init == /\ order = <<>> /\ made = 0 /\ gone = {} /\ limit \in Limits /\ scheduled = FALSE

(* The list with the entry at `place` in front. *)
ToFront(place) ==
    [n \in 1..Len(order) |->
        IF n = 1 THEN order[place] ELSE IF n <= place THEN order[n - 1] ELSE order[n]]

Add ==
    /\ made < Limit
    /\ made' = made + 1
    /\ order' = [n \in 1..(Len(order) + 1) |-> IF n = 1 THEN made + 1 ELSE order[n - 1]]
    /\ UNCHANGED <<gone, limit, scheduled>>

Access(place) ==
    /\ order' = ToFront(place)
    /\ scheduled' = (scheduled \/ Len(order) > limit)
    /\ UNCHANGED <<made, gone, limit>>

SetLimit(size) ==
    /\ limit' = size
    /\ scheduled' = (scheduled \/ Len(order) > size)
    /\ UNCHANGED <<order, made, gone>>

CleanUp ==
    /\ scheduled
    /\ scheduled' = FALSE
    /\ LET kept == IF Len(order) > limit THEN limit ELSE Len(order)
       IN  /\ order' = [n \in 1..kept |-> order[n]]
           /\ gone' = gone \cup {order[n] : n \in (kept + 1)..Len(order)}
    /\ UNCHANGED <<made, limit>>

Next ==
    \/ Add
    \/ CleanUp
    \/ \E place \in 1..Len(order) : Access(place)
    \/ \E size \in Limits : SetLimit(size)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
Kept == {order[n] : n \in 1..Len(order)}

TypeOK ==
    /\ order \in Seq(Nat) /\ made \in Nat /\ gone \subseteq Nat /\ limit \in Nat
    /\ scheduled \in BOOLEAN

(* An entry is in the list once, or it was deleted. *)
KeepsEach ==
    /\ \A m, n \in 1..Len(order) : m # n => order[m] # order[n]
    /\ Kept \cup gone = 1..made
    /\ Kept \cap gone = {}

(* A clean-up leaves no more than the limit, and deletes nothing without need. *)
CleansUp ==
    [][/\ scheduled /\ ~scheduled' => Len(order') <= limit
       /\ gone' # gone => Len(order') = limit]_vars
=============================================================================
