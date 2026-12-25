---------------------------- MODULE AsyncAction ----------------------------
(***************************************************************************)
(* Async actions that each add one to a counter, with an optimistic state  *)
(* that shows the result at once.  The screen has the result from the      *)
(* click on: React drops the optimistic state only together with the       *)
(* commit of the real one, when no action runs any more.                   *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit

VARIABLES
    started,  \* how many actions the user started
    running,  \* how many of them still run
    real,     \* the state without the optimistic updates, as far as it is on the screen
    pending   \* what `isPending` of useTransition shows

vars == <<started, running, real, pending>>

Init ==
    /\ started = 0
    /\ running = 0
    /\ real = 0
    /\ pending = FALSE

Start ==
    /\ started < Limit
    /\ started' = started + 1
    /\ running' = running + 1
    /\ pending' = TRUE
    /\ UNCHANGED real

(* The server answers, and the action updates the real state. *)
Respond ==
    /\ running > 0
    /\ running' = running - 1
    /\ UNCHANGED <<started, real, pending>>

(* All updates of all overlapping actions are in one commit. *)
Commit ==
    /\ running = 0
    /\ pending
    /\ real' = started
    /\ pending' = FALSE
    /\ UNCHANGED <<started, running>>

Next == Start \/ Respond \/ Commit

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ started \in Nat
    /\ running \in 0..started
    /\ real \in 0..started
    /\ pending \in BOOLEAN

ShowsThatItRuns == running > 0 => pending

NoResultIsMissing == ~pending => real = started
=============================================================================
