----------------------------- MODULE HiddenTree -----------------------------
(***************************************************************************)
(* A counter next to an `Activity` and one inside it.  Every update adds   *)
(* one to both.  React may leave the hidden one behind, and has to catch   *)
(* up before it shows it.                                                  *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit

VARIABLES
    added,    \* how many updates there were
    outside,  \* the number next to the panel
    inside,   \* the number in the panel
    hidden,   \* whether the panel is hidden
    layout    \* whether its layout effects are set up

vars == <<added, outside, inside, hidden, layout>>

Init ==
    /\ added = 0
    /\ outside = 0
    /\ inside = 0
    /\ hidden = TRUE
    /\ layout = FALSE

(* A commit shows some more of the updates.  It may also hide or show the panel. *)
Commit ==
    /\ outside' \in outside..added'
    /\ inside' \in inside..outside'
    /\ hidden' \in BOOLEAN
    /\ ~hidden' => inside' = outside'
    /\ layout' = ~hidden'

(* An urgent update shows itself before its event ends. *)
Add ==
    /\ added' = added + 1
    /\ Commit

(* A task, or the event that toggles the panel. *)
Work == UNCHANGED added /\ Commit

Next == Add \/ Work

Spec == Init /\ [][Next]_vars

StateConstraint == added <= Limit
-----------------------------------------------------------------------------
TypeOK ==
    /\ added \in Nat
    /\ outside \in 0..added
    /\ inside \in 0..outside
    /\ hidden \in BOOLEAN
    /\ layout \in BOOLEAN

(* The user never sees one half of an update. *)
ShowsWholeUpdates == ~hidden => inside = outside

EffectsAreThoseOfTheScreen == layout = ~hidden

(* React keeps the state of a panel, whether it is hidden or not. *)
KeepsState == [][inside <= inside' /\ outside <= outside']_vars
=============================================================================
