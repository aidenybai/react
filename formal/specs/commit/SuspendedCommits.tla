-------------------------- MODULE SuspendedCommits --------------------------
(***************************************************************************)
(* A commit can wait for the resources of its new nodes, such as images    *)
(* and stylesheets.  Version v of the screen needs resource v.  A          *)
(* transition keeps the previous version on the screen until its resource  *)
(* has loaded.  An urgent update doesn't wait.                             *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit  \* how many updates there are

VARIABLES
    shown,   \* the version on the screen
    wanted,  \* the version of the last update
    urgent,  \* the versions that must not wait
    loaded   \* the resources that have loaded

vars == <<shown, wanted, urgent, loaded>>

Init ==
    /\ shown = 0
    /\ wanted = 0
    /\ urgent = {}
    /\ loaded = {0}

Update ==
    /\ wanted < Limit
    /\ wanted' = wanted + 1
    /\ urgent' \in {urgent, urgent \cup {wanted + 1}}
    /\ UNCHANGED <<shown, loaded>>

Load(v) ==
    /\ v \notin loaded
    /\ loaded' = loaded \cup {v}
    /\ UNCHANGED <<shown, wanted, urgent>>

Show(v) ==
    /\ v \in (shown + 1)..wanted
    /\ v \in loaded \cup urgent
    /\ shown' = v
    /\ UNCHANGED <<wanted, urgent, loaded>>

Next ==
    \/ Update
    \/ \E v \in 1..Limit : Load(v)
    \/ \E v \in 1..Limit : Show(v)

Spec == Init /\ [][Next]_vars
FairSpec ==
    /\ Spec
    /\ WF_vars(\E v \in 1..Limit : Show(v))
    /\ WF_vars(\E v \in 1..Limit : Load(v))
-----------------------------------------------------------------------------
TypeOK ==
    /\ wanted \in 0..Limit
    /\ shown \in 0..wanted
    /\ urgent \in SUBSET (1..wanted)
    /\ loaded \in SUBSET (0..Limit)

(* What a transition shows is complete. *)
ShowsComplete == shown \in loaded \cup urgent

(* The screen never goes back to an earlier version. *)
GoesForward == [][shown' >= shown]_vars

EndsUpToDate == <>[](shown = wanted)
=============================================================================
