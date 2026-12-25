------------------------------ MODULE Pending ------------------------------
(***************************************************************************)
(* The counter that tells a response of React Server Components when it is   *)
(* complete. It has one for each task without a row, and one for each row     *)
(* that waits for the destination. A task can make more tasks and rows. When  *)
(* the counter is zero, nothing can come any more, and the response ends, as   *)
(* soon as the destination has room.                                          *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Most  \* how many tasks, and how many rows, there can be at once

VARIABLES
    unfinished,  \* tasks that have no row yet
    queued,      \* rows that wait for the destination
    pending,     \* the counter
    ended

vars == <<unfinished, queued, pending, ended>>

Init ==
    /\ unfinished = 1
    /\ queued = 0
    /\ pending = 1
    /\ ended = FALSE

(* Tasks run and rows are written. Without a task there are no new rows. *)
Work ==
    /\ ~ended
    /\ unfinished' \in 0..Most
    /\ queued' \in 0..Most
    /\ unfinished = 0 => unfinished' = 0 /\ queued' <= queued
    /\ pending' = unfinished' + queued'
    /\ ended' \in BOOLEAN
    /\ ended' => pending' = 0

Next == Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ unfinished \in Nat
    /\ queued \in Nat
    /\ ended \in BOOLEAN

CountsWhatIsLeft == pending = unfinished + queued
EndsWhenNothingIsLeft == ended => unfinished = 0 /\ queued = 0
EndIsFinal == [][ended => UNCHANGED vars]_vars
=============================================================================
