-------------------------------- MODULE Refs --------------------------------
(***************************************************************************)
(* The refs of nodes that commit after commit get another ref, hide, show  *)
(* and go away.  Each step detaches or attaches one ref.  A commit         *)
(* detaches every ref that changes before it attaches one, so a ref that   *)
(* moves from one node to another ends with the new node, and not empty.   *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Count,  \* how many nodes there are
    Refs    \* the refs

Owners == 1..Count
None == "none"
Empty == 0

ASSUME RefsNotNone == None \notin Refs

VARIABLES
    wanted,  \* the ref that each node has in the last commit, or None when it isn't shown
    held,    \* the ref that is attached to each node, or None
    current  \* the node that each ref holds, or Empty

vars == <<wanted, held, current>>

(* The app gives a ref to one node at a time. *)
IsOneToOne(owned) == \A o, p \in Owners : owned[o] = owned[p] /\ owned[o] # None => o = p

Owned == [Owners -> Refs \cup {None}]
IsStale(o) == held[o] # None /\ held[o] # wanted[o]
Settled == held = wanted

Init ==
    /\ wanted \in Owned
    /\ IsOneToOne(wanted)
    /\ held = wanted
    /\ current = [r \in Refs |->
                    IF \E o \in Owners : wanted[o] = r THEN CHOOSE o \in Owners : wanted[o] = r
                    ELSE Empty]

Commit ==
    /\ Settled
    /\ wanted' \in Owned
    /\ IsOneToOne(wanted')
    /\ UNCHANGED <<held, current>>

Detach(o) ==
    /\ IsStale(o)
    /\ held' = [held EXCEPT ![o] = None]
    /\ current' = [current EXCEPT ![held[o]] = Empty]
    /\ UNCHANGED wanted

Attach(o) ==
    /\ held[o] = None
    /\ wanted[o] # None
    /\ \A p \in Owners : ~IsStale(p)
    /\ held' = [held EXCEPT ![o] = wanted[o]]
    /\ current' = [current EXCEPT ![wanted[o]] = o]
    /\ UNCHANGED wanted

Next == Commit \/ \E o \in Owners : Detach(o) \/ Attach(o)

Spec == Init /\ [][Next]_vars
FairSpec == Spec /\ WF_vars(\E o \in Owners : Detach(o) \/ Attach(o))
-----------------------------------------------------------------------------
TypeOK ==
    /\ wanted \in Owned
    /\ held \in Owned
    /\ current \in [Refs -> Owners \cup {Empty}]

(* A ref holds the node that it is attached to, and no other. *)
HoldsItsOwner ==
    \A r \in Refs, o \in Owners : current[r] = o <=> held[o] = r

(* After a commit a ref holds the node that has it, and is empty when no node on the screen has it. *)
EndsRight ==
    Settled => \A r \in Refs :
        /\ \A o \in Owners : wanted[o] = r => current[r] = o
        /\ (\A o \in Owners : wanted[o] # r) => current[r] = Empty

Settles == []<>Settled
=============================================================================
