---------------------------- MODULE Uncontrolled ----------------------------
(***************************************************************************)
(* A control that keeps its own value.  A render changes what a reset goes *)
(* back to, and never what the control shows.  Only the user, a reset and  *)
(* a new element change that.                                              *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Count  \* how many values the control can have

VARIABLES
    shown,     \* what the control shows
    fallback,  \* what a reset goes back to: `defaultValue` or `defaultChecked`
    told       \* how often onChange was called in the last step

vars == <<shown, fallback, told>>

Values == 1..Count

Init ==
    /\ shown = 1
    /\ fallback = 1
    /\ told = 0

Edit(value) ==
    /\ value # shown
    /\ shown' = value
    /\ told' = 1
    /\ UNCHANGED fallback

Render(value) == fallback' = value /\ told' = 0 /\ UNCHANGED shown

Reset == shown' = fallback /\ told' = 0 /\ UNCHANGED fallback

(* Another key makes another element. *)
Replace(value) ==
    /\ fallback' = value
    /\ shown' = value
    /\ told' = 0

Next ==
    \/ \E value \in Values : Edit(value) \/ Render(value) \/ Replace(value)
    \/ Reset

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ shown \in Values
    /\ fallback \in Values
    /\ told \in 0..1

(* What the user changes is told in the same step, and nothing else is. *)
TellsEachEdit == [][told' = 1 <=> \E value \in Values : Edit(value)]_vars

(* The value on the screen changes with an edit, a reset or a new element only. *)
RendersKeepEdits == [][\A value \in Values : Render(value) => shown' = shown]_vars
=============================================================================
