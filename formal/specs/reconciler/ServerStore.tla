---------------------------- MODULE ServerStore -----------------------------
(***************************************************************************)
(* Components of a server page that read a store.  Each shows what the     *)
(* server had until it is live, and the current store from then on.        *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS Reader, Shell, Limit
ASSUME Constants == Shell \in Reader /\ Limit \in Nat /\ Limit > 0

VARIABLES
    store,  \* the store, which was 0 on the server
    value,  \* what each reader shows
    live    \* the readers that have subscribed

vars == <<store, value, live>>

Init ==
    /\ store = 1
    /\ value = [r \in Reader |-> 0]
    /\ live = [r \in Reader |-> FALSE]

Next ==
    /\ store' \in {store, store + 1} /\ store' <= Limit
    /\ live' \in [Reader -> BOOLEAN]
    /\ \A r \in Reader : (live[r] => live'[r]) /\ (live'[r] => live'[Shell])
    /\ value' = [r \in Reader |-> IF live'[r] THEN store' ELSE 0]

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ store \in 1..Limit
    /\ value \in [Reader -> 0..Limit]
    /\ live \in [Reader -> BOOLEAN]

ShowsTheStore == \A r \in Reader : value[r] = IF live[r] THEN store ELSE 0

ShellComesFirst == \A r \in Reader : live[r] => live[Shell]
=============================================================================
