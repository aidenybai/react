----------------------------- MODULE FormStatus -----------------------------
(***************************************************************************)
(* The status of a form.  It has the data of the last submission from the  *)
(* event on, until no action runs.  Then the form or its error shows.      *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit
ASSUME ConstantType == Limit \in Nat

VARIABLES
    submitted,  \* how many submissions there were
    running,    \* how many of their actions run
    failed,     \* whether an action failed
    shown,      \* "form", or "error" of its boundary
    data        \* the submission in the status, or 0 when nothing is pending

vars == <<submitted, running, failed, shown, data>>

Init == submitted = 0 /\ running = 0 /\ failed = FALSE /\ shown = "form" /\ data = 0

Submit ==
    /\ submitted < Limit /\ ~failed
    /\ submitted' = submitted + 1
    /\ running' = running + 1
    /\ data' = submitted'
    /\ UNCHANGED <<failed, shown>>

Answer ==
    /\ running > 0
    /\ running' = running - 1
    /\ failed' \in {failed, TRUE}
    /\ UNCHANGED <<submitted, shown, data>>

Commit ==
    /\ running = 0
    /\ data' = 0
    /\ shown' = IF failed THEN "error" ELSE "form"
    /\ UNCHANGED <<submitted, running, failed>>

Next == Submit \/ Answer \/ Commit

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ submitted \in 0..Limit /\ running \in 0..submitted /\ data \in 0..submitted
    /\ failed \in BOOLEAN /\ shown \in {"form", "error"}

PendingShowsTheLast == running > 0 => data = submitted /\ shown = "form"

OnlyFailuresShow == shown = "error" => failed /\ data = 0
=============================================================================
