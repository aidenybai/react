----------------------------- MODULE Indicator ------------------------------
(***************************************************************************)
(* The default indicator of a root.  It shows as long as a transition or   *)
(* an action goes on that shows no loading state itself.                   *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit
ASSUME ConstantType == Limit \in Nat

VARIABLES
    asked,   \* how many updates there were
    shown,   \* the last of them that the page shows
    acting,  \* whether an action runs
    silent,  \* whether something that goes on has no loading state
    on       \* whether the indicator shows

vars == <<asked, shown, acting, silent, on>>

Working == acting \/ shown < asked

Init == asked = 0 /\ shown = 0 /\ acting = FALSE /\ silent = FALSE /\ on = FALSE

Indicate ==
    /\ silent' \in BOOLEAN /\ on' \in BOOLEAN
    /\ silent' => on'
    /\ on' => Working'

Update ==
    /\ asked < Limit
    /\ asked' = asked + 1
    /\ UNCHANGED <<shown, acting>>
    /\ Indicate

Act ==
    /\ ~acting
    /\ acting' = TRUE
    /\ UNCHANGED <<asked, shown>>
    /\ Indicate

(* The update at the end of an action is a transition without a loading state. *)
Finish ==
    /\ acting /\ asked < Limit
    /\ acting' = FALSE
    /\ asked' = asked + 1
    /\ silent' = TRUE
    /\ UNCHANGED shown
    /\ Indicate

Work ==
    /\ shown' \in shown..asked
    /\ UNCHANGED <<asked, acting>>
    /\ silent' = (silent /\ Working')
    /\ on' \in {on, FALSE}
    /\ Indicate

Next == Update \/ Act \/ Finish \/ Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ asked \in 0..Limit /\ shown \in 0..asked
    /\ acting \in BOOLEAN /\ silent \in BOOLEAN /\ on \in BOOLEAN

SilentWorkShows == silent => on

StopsWithTheWork == on => Working
=============================================================================
