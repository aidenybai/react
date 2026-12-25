---------------------------- MODULE BeforeInput -----------------------------
(***************************************************************************)
(* What a user puts into a text field.  `onBeforeInput` tells each text    *)
(* once and in order, whether a key, a composition or a paste makes it,    *)
(* and none for a key that puts nothing in.                                *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS
    Count,  \* how many texts there are
    Limit   \* how many steps there are

VARIABLES
    inserted,     \* the texts that the browser put in
    told,         \* those of `onBeforeInput`
    isComposing,
    compositions, \* the events of compositions that the app got
    steps

vars == <<inserted, told, isComposing, compositions, steps>>

Texts == 1..Count

Init ==
    /\ inserted = <<>>
    /\ told = <<>>
    /\ isComposing = FALSE
    /\ compositions = 0
    /\ steps = 0

Step == steps < Limit /\ steps' = steps + 1

Insert(text) ==
    /\ Step
    /\ ~isComposing
    /\ inserted' = Append(inserted, text)
    /\ told' = Append(told, text)
    /\ UNCHANGED <<isComposing, compositions>>

PressOther == Step /\ UNCHANGED <<inserted, told, isComposing, compositions>>

StartComposition ==
    /\ Step
    /\ ~isComposing
    /\ isComposing' = TRUE
    /\ compositions' = compositions + 1
    /\ UNCHANGED <<inserted, told>>

EndComposition(text) ==
    /\ Step
    /\ isComposing
    /\ isComposing' = FALSE
    /\ compositions' = compositions + 1
    /\ inserted' = Append(inserted, text)
    /\ told' = Append(told, text)

Next ==
    \/ \E text \in Texts : Insert(text) \/ EndComposition(text)
    \/ PressOther
    \/ StartComposition

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ inserted \in Seq(Texts)
    /\ told \in Seq(Texts)
    /\ isComposing \in BOOLEAN
    /\ compositions \in Nat
    /\ steps \in 0..Limit

TellsEachText == told = inserted

(* Each start has its end. *)
IsPaired == isComposing <=> compositions % 2 = 1
=============================================================================
