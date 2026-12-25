----------------------------- MODULE Batching -------------------------------
(***************************************************************************)
(* The updates of event handlers.  What a click changes is on the screen   *)
(* when the click is over, so the next one sees it, and a move of the      *)
(* mouse may wait.  All updates of an event come in one commit, whichever  *)
(* handlers make them, and `flushSync` has one of its own.                 *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit  \* how many events there are

VARIABLES
    value,    \* what the handlers have added up to
    shown,    \* what the screen has of it
    commits,  \* how often the screen changed
    allowed,  \* how often it may have changed
    events

vars == <<value, shown, commits, allowed, events>>

Init ==
    /\ value = 0
    /\ shown = 0
    /\ commits = 0
    /\ allowed = 0
    /\ events = 0

(* A part of it may come at once with `flushSync`. The rest comes with the event or later. *)
Event(flushed, amount, isUrgent) ==
    /\ events < Limit
    /\ events' = events + 1
    /\ value' = value + flushed + amount
    /\ allowed' = allowed + (IF flushed > 0 THEN 2 ELSE 1)
    /\ commits' \in commits..allowed'
    /\ \/ shown' = value'
       \/ ~isUrgent /\ shown' = (IF flushed > 0 THEN value + flushed ELSE shown)

Work ==
    /\ UNCHANGED <<value, allowed, events>>
    /\ shown # value
    /\ shown' = value
    /\ commits' = commits + 1
    /\ commits' <= allowed

Next ==
    \/ \E flushed \in 0..1, amount \in 0..3, isUrgent \in BOOLEAN :
           Event(flushed, amount, isUrgent)
    \/ Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ value \in Nat
    /\ shown \in Nat
    /\ commits \in Nat
    /\ allowed \in Nat
    /\ events \in 0..Limit

ShowsNoMore == shown <= value

IsBatched == commits <= allowed /\ allowed <= 2 * events

(* The screen never goes back. *)
Grows == [][shown <= shown' /\ value <= value']_vars
=============================================================================
