------------------------------ MODULE Polling ------------------------------
(***************************************************************************)
(* DevTools asks the page for the selected component again and again. A     *)
(* round has a request and a pause of a second, and the next one starts     *)
(* when both are over. The user can leave the page and come back, and        *)
(* selects another component in the end.                                     *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Rounds,   \* how many rounds there are
    Switches  \* how often the user leaves

VARIABLES
    state,     \* "running", "paused" or "aborted"
    asked,     \* how many requests there were
    left,      \* how often the user left
    waiting,   \* whether the last request has no answer yet
    ticking    \* whether its second isn't over

vars == <<state, asked, left, waiting, ticking>>

Init ==
    /\ state = "running"
    /\ asked = 1
    /\ left = 0
    /\ waiting = TRUE
    /\ ticking = TRUE

(* What happens when one of the two is over. *)
Finish(isWaiting, isTicking) ==
    IF state = "running" /\ ~isWaiting /\ ~isTicking
    THEN /\ asked' = asked + 1
         /\ waiting' = TRUE
         /\ ticking' = TRUE
    ELSE /\ asked' = asked
         /\ waiting' = isWaiting
         /\ ticking' = isTicking

Answer ==
    /\ waiting
    /\ asked < Rounds
    /\ Finish(FALSE, ticking)
    /\ UNCHANGED <<state, left>>

Tick ==
    /\ ticking
    /\ asked < Rounds
    /\ Finish(waiting, FALSE)
    /\ UNCHANGED <<state, left>>

(* The request is given up. *)
Pause ==
    /\ state = "running"
    /\ left < Switches
    /\ state' = "paused"
    /\ left' = left + 1
    /\ waiting' = FALSE
    /\ UNCHANGED <<asked, ticking>>

(* Only after the second: see repros/bugs/devtools-polling-twice.ts. *)
Resume ==
    /\ state = "paused"
    /\ ~waiting /\ ~ticking
    /\ state' = "running"
    /\ asked' = asked + 1
    /\ waiting' = TRUE
    /\ ticking' = TRUE
    /\ UNCHANGED left

Abort ==
    /\ state # "aborted"
    /\ state' = "aborted"
    /\ UNCHANGED <<asked, left, waiting, ticking>>

Next == Answer \/ Tick \/ Pause \/ Resume \/ Abort

Spec == Init /\ [][Next]_vars /\ WF_vars(Answer) /\ WF_vars(Tick) /\ WF_vars(Resume)
-----------------------------------------------------------------------------
TypeOK ==
    /\ state \in {"running", "paused", "aborted"}
    /\ asked \in Nat
    /\ left \in 0..Switches
    /\ waiting \in BOOLEAN
    /\ ticking \in BOOLEAN

(* The polling never stops by itself. *)
Alive == state = "running" => waiting \/ ticking

(* Nothing is asked for a component that isn't selected any more. *)
Quiet == [][state = "aborted" => asked' = asked]_vars
=============================================================================
