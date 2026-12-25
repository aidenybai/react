-------------------------- MODULE OptimisticErrors --------------------------
(***************************************************************************)
(* A list with an optimistic state on top.  Each action adds an entry at   *)
(* once.  Actions that overlap are a group.  When all of a group are over, *)
(* its entries that failed are gone and the others are real.  Clicks add   *)
(* real entries at any time.                                               *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit

VARIABLES
    clicked,     \* entries of clicks, which show at once
    running,     \* actions without an answer
    succeeded,   \* actions that succeeded
    failed,      \* actions that failed
    group,       \* actions of the group that isn't over, with those that have an answer
    ready,       \* successes in the groups that are over
    saved,       \* entries of actions that show as real
    optimistic   \* entries of actions that show ahead of their answer

vars == <<clicked, running, succeeded, failed, group, ready, saved, optimistic>>

Init ==
    /\ clicked = 0 /\ running = 0 /\ succeeded = 0 /\ failed = 0
    /\ group = 0 /\ ready = 0 /\ saved = 0 /\ optimistic = 0

Click ==
    /\ clicked' = clicked + 1
    /\ UNCHANGED <<running, succeeded, failed, group, ready, saved, optimistic>>

Send ==
    /\ running' = running + 1
    /\ group' = group + 1
    /\ optimistic' = optimistic + 1
    /\ UNCHANGED <<clicked, succeeded, failed, ready, saved>>

Answer(isError) ==
    /\ running > 0
    /\ running' = running - 1
    /\ IF isError THEN failed' = failed + 1 /\ UNCHANGED succeeded
                  ELSE succeeded' = succeeded + 1 /\ UNCHANGED failed
    /\ IF running = 1 THEN group' = 0 /\ ready' = succeeded' ELSE UNCHANGED <<group, ready>>
    /\ UNCHANGED <<clicked, saved, optimistic>>

(* The answers of a group show together, those of an earlier group maybe first. *)
Commit ==
    /\ saved' \in saved..ready
    /\ optimistic' \in group..optimistic
    /\ UNCHANGED <<clicked, running, succeeded, failed, group, ready>>

Next == Click \/ Send \/ (\E isError \in BOOLEAN : Answer(isError)) \/ Commit

Spec == Init /\ [][Next]_vars

StateConstraint == clicked + running + succeeded + failed <= Limit
-----------------------------------------------------------------------------
TypeOK ==
    /\ clicked \in Nat /\ running \in Nat /\ succeeded \in Nat /\ failed \in Nat
    /\ group \in Nat /\ ready \in Nat /\ saved \in Nat /\ optimistic \in Nat

(* An entry shows from the start of its action until all answers of its group are there. *)
EntriesStay == optimistic >= group /\ group >= running

(* No result shows before its group is over. *)
NothingMadeUp ==
    /\ saved <= ready /\ ready <= succeeded
    /\ running = 0 => group = 0 /\ ready = succeeded
=============================================================================
