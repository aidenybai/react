---------------------------- MODULE ClientCache ----------------------------
(***************************************************************************)
(* Two components read one cached function.  They always show the same     *)
(* result.  An update that starts when nothing else is pending gets a      *)
(* result that is at least as new as the update.                           *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit

VARIABLES
    version,  \* what the function would return now
    updates,  \* how many updates there were
    fresh,    \* the version when the last update without other work started
    shown,    \* the update that the screen has
    first,    \* the result that the first component shows
    second    \* the result that the second one shows

vars == <<version, updates, fresh, shown, first, second>>

Init ==
    /\ version = 0
    /\ updates = 0
    /\ fresh = 0
    /\ shown = 0
    /\ first = 0
    /\ second = 0

Change ==
    /\ version < Limit
    /\ version' = version + 1
    /\ UNCHANGED <<updates, fresh, shown, first, second>>

(* Keeps the screen, or shows a later update, with one result for all. *)
Work ==
    \/ UNCHANGED <<shown, first, second>>
    \/ /\ shown' \in (shown + 1)..updates'
       /\ first' \in first..version
       /\ first' >= fresh'
       /\ second' = first'

Update ==
    /\ updates < Limit
    /\ updates' = updates + 1
    /\ \/ shown = updates /\ fresh' = version
       \/ fresh' = fresh
    /\ UNCHANGED version
    /\ Work

Next == Change \/ Update \/ (UNCHANGED <<version, updates, fresh>> /\ Work)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ version \in Nat /\ updates \in Nat /\ fresh \in Nat
    /\ shown \in Nat /\ first \in Nat /\ second \in Nat

NeverTears == first = second

(* A result is one that the function returned, and none that is too old. *)
IsFresh ==
    /\ fresh <= version /\ first <= version /\ shown <= updates
    /\ shown = updates => first >= fresh

(* The screen never goes back to an older update or result. *)
NeverGoesBack == [][shown' >= shown /\ first' >= first]_vars
=============================================================================
