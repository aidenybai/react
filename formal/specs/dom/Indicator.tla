----------------------------- MODULE Indicator ------------------------------
(***************************************************************************)
(* The default indicator of a transition: React lets the browser show that *)
(* a navigation is going on, by one to the same page that ends with the    *)
(* transition.  It waits a little, in case the transition is fast, and     *)
(* leaves the navigations of the app alone.                                *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit  \* how many navigations of the app there are

VARIABLES
    isDone,      \* whether the transition has ended
    ongoing,     \* the navigation that the browser shows
    navigations, \* those that the app has begun
    failed       \* how many of these did not end by themselves

vars == <<isDone, ongoing, navigations, failed>>

Kinds == {"none", "app", "react"}

Init ==
    /\ isDone = FALSE
    /\ ongoing = "none"
    /\ navigations = 0
    /\ failed = 0

(* A timer has run. *)
Show ==
    /\ ~isDone
    /\ ongoing = "none"
    /\ ongoing' = "react"
    /\ UNCHANGED <<isDone, navigations, failed>>

(* The app may replace the one of React, and one of its own. *)
Navigate ==
    /\ navigations < Limit
    /\ ongoing' = "app"
    /\ navigations' = navigations + 1
    /\ failed' = IF ongoing = "app" THEN failed + 1 ELSE failed
    /\ UNCHANGED isDone

Arrive ==
    /\ ongoing = "app"
    /\ ongoing' = "none"
    /\ UNCHANGED <<isDone, navigations, failed>>

End ==
    /\ ~isDone
    /\ isDone' = TRUE
    /\ ongoing' = IF ongoing = "react" THEN "none" ELSE ongoing
    /\ UNCHANGED <<navigations, failed>>

Next == Show \/ Navigate \/ Arrive \/ End

Spec == Init /\ [][Next]_vars /\ WF_vars(Show)
-----------------------------------------------------------------------------
TypeOK ==
    /\ isDone \in BOOLEAN
    /\ ongoing \in Kinds
    /\ navigations \in 0..Limit
    /\ failed \in 0..navigations

NothingAfterTheEnd == isDone => ongoing # "react"

(* React ends none of the navigations of the app. *)
KeepsTheApp ==
    [][ongoing = "app" /\ ongoing' # "app" => ongoing' = "none" /\ failed' = failed]_vars

Shows == (~isDone /\ ongoing = "none") ~> (isDone \/ ongoing # "none")
=============================================================================
