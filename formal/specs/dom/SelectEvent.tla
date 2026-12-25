---------------------------- MODULE SelectEvent -----------------------------
(***************************************************************************)
(* `onSelect` of a text field.  It tells every new selection once, when    *)
(* the browser gives React a chance to look, and none while the mouse is   *)
(* down.  After a focus it tells the selection again.                      *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit  \* how many steps there are

VARIABLES
    isFocused,
    isDragging,
    range,  \* the selection, a number for each
    told,   \* the one of the last call since the focus, 0 for none
    calls,
    steps

vars == <<isFocused, isDragging, range, told, calls, steps>>

Ranges == 1..3

Init ==
    /\ isFocused = FALSE
    /\ isDragging = FALSE
    /\ range = 1
    /\ told = 0
    /\ calls = 0
    /\ steps = 0

Step == steps < Limit /\ steps' = steps + 1

(* The events after which React looks at the selection. *)
Look ==
    IF isFocused' /\ ~isDragging' /\ told # range'
    THEN told' = range' /\ calls' = calls + 1
    ELSE UNCHANGED <<told, calls>>

ToggleFocus ==
    /\ Step
    /\ isFocused' = ~isFocused
    /\ told' = 0
    /\ UNCHANGED <<isDragging, range, calls>>

SelectByKey(next) ==
    /\ Step
    /\ isFocused
    /\ range' = next
    /\ UNCHANGED <<isFocused, isDragging>>
    /\ Look

Press == Step /\ isDragging' = TRUE /\ UNCHANGED <<isFocused, range, told, calls>>

Drag(next) ==
    /\ Step
    /\ isDragging
    /\ range' = next
    /\ UNCHANGED <<isFocused, isDragging>>
    /\ Look

Release ==
    /\ Step
    /\ isDragging' = FALSE
    /\ UNCHANGED <<isFocused, range>>
    /\ Look

Next ==
    \/ ToggleFocus \/ Press \/ Release
    \/ \E next \in Ranges : SelectByKey(next) \/ Drag(next)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ isFocused \in BOOLEAN
    /\ isDragging \in BOOLEAN
    /\ range \in Ranges
    /\ told \in Ranges \cup {0}
    /\ calls \in Nat
    /\ steps \in 0..Limit

(* What the app was told last is what the field shows, but for a drag. *)
IsUpToDate == ~isDragging /\ told # 0 => told = range

NoneWithoutFocus == ~isFocused => told = 0

OnePerStep == calls <= steps
=============================================================================
