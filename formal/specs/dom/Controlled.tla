----------------------------- MODULE Controlled -----------------------------
(***************************************************************************)
(* A control whose value comes from state.  Its handler of onChange        *)
(* accepts an edit at once, in a transition, or not at all.  When the      *)
(* event ends the control shows the state again, so an edit stays only if  *)
(* the state has it.  Each edit is told once.                          *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Count  \* how many values the control can have

VARIABLES
    shown,    \* what the control shows
    state,    \* the state that was committed last
    latest,   \* the state after the updates that wait
    told      \* how often onChange was called in the last step

vars == <<shown, state, latest, told>>

Values == 1..Count
First == 1
Answers == {"accept", "defer", "ignore"}

Init ==
    /\ shown = First
    /\ state = First
    /\ latest = First
    /\ told = 0

Commit(value) == state' = value /\ shown' = value

(* The user's value is on the screen before the handler runs, and not after it. *)
Edit(value, answer) ==
    /\ value # shown
    /\ told' = 1
    /\ \/ answer = "accept" /\ Commit(value) /\ latest' = value
       \/ answer = "defer" /\ latest' = value /\ UNCHANGED <<shown, state>>
       \/ answer = "ignore" /\ UNCHANGED <<shown, state, latest>>

(* The program sets the state outside of an edit. *)
Set(value) ==
    /\ Commit(value)
    /\ latest' = value
    /\ told' = 0

(* A task commits what a transition left. *)
Work ==
    /\ Commit(latest)
    /\ told' = 0
    /\ UNCHANGED latest

(* A reset of the form or a task that has nothing to commit yet. *)
Rest == told' = 0 /\ UNCHANGED <<shown, state, latest>>

Next ==
    \/ \E value \in Values, answer \in Answers : Edit(value, answer)
    \/ \E value \in Values : Set(value)
    \/ Work
    \/ Rest

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ shown \in Values
    /\ state \in Values
    /\ latest \in Values
    /\ told \in 0..1

ShowsState == shown = state

(* What the user changes is told in the same step, and nothing else is. *)
TellsEachEdit == [][told' = 1 <=> \E value \in Values, answer \in Answers : Edit(value, answer)]_vars
=============================================================================
