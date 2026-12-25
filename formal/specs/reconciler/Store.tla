------------------------------- MODULE Store -------------------------------
(***************************************************************************)
(* useSyncExternalStore.  The store changes at any time, also while a      *)
(* transition renders that mounts another reader.  Readers that subscribed *)
(* show a change when its event ends.  A new reader subscribes in an       *)
(* effect after the commit, and until then it may lag behind.  But no two  *)
(* readers on the screen ever differ.                                      *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS Reader, Limit

VARIABLES
    store,  \* the version of the store
    shown,  \* the version that each reader on the screen shows
    busy    \* whether React has a task

vars == <<store, shown, busy>>

Init ==
    /\ store = 0
    /\ \E readers \in SUBSET Reader : shown = [reader \in readers |-> 0]
    /\ busy \in BOOLEAN

IsBehind == \E reader \in DOMAIN shown : shown[reader] # store

Change ==
    /\ store' = store + 1
    /\ \/ shown' = [reader \in DOMAIN shown |-> store + 1]
       \/ shown' = shown
    /\ busy' \in BOOLEAN
    /\ IsBehind' => busy'

(* What commits has read the store as it is at the commit. *)
Commit(readers) ==
    /\ shown' = [reader \in readers |-> store]
    /\ busy' \in BOOLEAN
    /\ UNCHANGED store

Wait ==
    /\ busy' \in BOOLEAN
    /\ IsBehind => busy'
    /\ UNCHANGED <<store, shown>>

Next == Change \/ Wait \/ \E readers \in SUBSET Reader : Commit(readers)

Spec == Init /\ [][Next]_vars

StateConstraint == store <= Limit
-----------------------------------------------------------------------------
TypeOK ==
    /\ store \in Nat
    /\ DOMAIN shown \in SUBSET Reader
    /\ busy \in BOOLEAN

NeverTears == \A a, b \in DOMAIN shown : shown[a] = shown[b]

CatchesUp == ~busy => \A reader \in DOMAIN shown : shown[reader] = store
=============================================================================
