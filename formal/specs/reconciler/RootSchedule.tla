---------------------------- MODULE RootSchedule ----------------------------
(***************************************************************************)
(* Several roots with updates.  An event may update some of them.  What it *)
(* updates urgently is on the screen when the event ends.  The rest waits  *)
(* for a task, and no root that has work is left without one.              *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS Root, Limit

VARIABLES
    wanted,  \* the number of the last update of each root
    shown,   \* the number of the update that each root shows
    busy     \* whether React has a task

vars == <<wanted, shown, busy>>

Init ==
    /\ wanted = [root \in Root |-> 0]
    /\ shown = [root \in Root |-> 0]
    /\ busy \in BOOLEAN

HasWork == \E root \in Root : shown[root] # wanted[root]

(* Every update replaces the state, so an urgent one shows itself without those that wait. *)
Event(urgent, later) ==
    /\ urgent \cap later = {}
    /\ wanted' = [root \in Root |->
                     IF root \in urgent \cup later THEN wanted[root] + 1 ELSE wanted[root]]
    /\ shown' = [root \in Root |-> IF root \in urgent THEN wanted[root] + 1 ELSE shown[root]]
    /\ busy' \in BOOLEAN
    /\ HasWork' => busy'

(* A task may show some of the updates that wait, but never goes back to an older one.  It *)
(* may also stop at a paint and show nothing new.                                          *)
Task ==
    /\ busy
    /\ shown' \in [Root -> UNION {0..wanted[root] : root \in Root}]
    /\ \A root \in Root : shown[root] <= shown'[root] /\ shown'[root] <= wanted[root]
    /\ UNCHANGED wanted
    /\ busy' \in BOOLEAN
    /\ HasWork' => busy'

Next ==
    \/ \E urgent, later \in SUBSET Root : Event(urgent, later)
    \/ Task

Spec == Init /\ [][Next]_vars

StateConstraint == \A root \in Root : wanted[root] <= Limit
-----------------------------------------------------------------------------
TypeOK ==
    /\ wanted \in [Root -> Nat]
    /\ shown \in [Root -> Nat]
    /\ busy \in BOOLEAN

NoneIsForgotten == HasWork => busy

NeverAhead == \A root \in Root : shown[root] <= wanted[root]
=============================================================================
