-------------------------------- MODULE Lazy --------------------------------
(***************************************************************************)
(* `lazy(load)`.  React calls load at the first render and keeps its        *)
(* promise, so it never loads twice.  A load that throws at once counts as  *)
(* not begun, and the next render tries again.  Each render gets the module,*)
(* throws the promise, or throws the reason of its rejection.               *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit  \* how often load may throw at once

VARIABLES
    status,  \* what React knows of the module
    loads,   \* how many promises load returned
    failed,  \* how often load threw at once
    answer   \* what the last render got

vars == <<status, loads, failed, answer>>

Settled == {"resolved", "rejected"}
Status == {"new", "pending"} \cup Settled

Init == status = "new" /\ loads = 0 /\ failed = 0 /\ answer = "nothing"

(* The promise may be settled as soon as React has it. *)
Load(outcome) ==
    /\ status = "new"
    /\ status' = outcome
    /\ loads' = loads + 1
    /\ answer' = outcome
    /\ failed' = failed

Fail ==
    /\ status = "new"
    /\ failed < Limit
    /\ failed' = failed + 1
    /\ answer' = "failed"
    /\ UNCHANGED <<status, loads>>

Render ==
    /\ status # "new"
    /\ answer' = status
    /\ UNCHANGED <<status, loads, failed>>

Settle(outcome) ==
    /\ status = "pending"
    /\ status' = outcome
    /\ UNCHANGED <<loads, failed, answer>>

Next ==
    \/ \E outcome \in Status \ {"new"} : Load(outcome)
    \/ \E outcome \in Settled : Settle(outcome)
    \/ Fail
    \/ Render

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
LoadsOnce == loads = (IF status = "new" THEN 0 ELSE 1)

AnswersInOrder ==
    /\ answer \in Settled => status = answer
    /\ answer = "pending" => status # "new"

Inv == status \in Status /\ LoadsOnce /\ AnswersInOrder

StaysSettled == [][(status \in Settled) => (status' = status)]_vars
=============================================================================
