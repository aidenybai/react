------------------------------- MODULE Radio --------------------------------
(***************************************************************************)
(* A group of radio buttons whose choice comes from state.  The browser    *)
(* unchecks the others when one is checked, also those that React didn't   *)
(* render again.  When the event ends the state decides which is checked,  *)
(* also after buttons come, go, move or change their name.                 *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Count  \* how many radio buttons there are

VARIABLES
    checked,  \* the buttons that are checked
    choice,   \* the state: a button, or 0 for none
    mounted,  \* the buttons on the page
    told      \* how often onChange was called in the last step

vars == <<checked, choice, mounted, told>>

Buttons == 1..Count

Init ==
    /\ checked = {1}
    /\ choice = 1
    /\ mounted = Buttons
    /\ told = 0

Click(button, isAccepted) ==
    /\ button \in mounted
    /\ told' = IF button = choice THEN 0 ELSE 1
    /\ choice' = IF isAccepted THEN button ELSE choice
    /\ checked' = {choice'} \cap mounted
    /\ UNCHANGED mounted

Choose(button) ==
    /\ choice' = button
    /\ checked' = {button} \cap mounted
    /\ told' = 0
    /\ UNCHANGED mounted

Toggle(button) ==
    /\ mounted' = IF button \in mounted THEN mounted \ {button} ELSE mounted \cup {button}
    /\ checked' = {choice} \cap mounted'
    /\ told' = 0
    /\ UNCHANGED choice

Next ==
    \/ \E button \in Buttons, isAccepted \in BOOLEAN : Click(button, isAccepted)
    \/ \E button \in Buttons \cup {0} : Choose(button)
    \/ \E button \in Buttons : Toggle(button)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ checked \in SUBSET Buttons
    /\ choice \in Buttons \cup {0}
    /\ mounted \in SUBSET Buttons
    /\ told \in 0..1

ShowsChoice == checked = {choice} \cap mounted

NeverTwo == \A one, two \in checked : one = two

(* Only a click tells, and only one that chooses another button. *)
TellsOtherChoices ==
    [][told' = 1 => \E button \in mounted \ {choice}, isAccepted \in BOOLEAN :
                       Click(button, isAccepted)]_vars
=============================================================================
