------------------------- MODULE FragmentInstances -------------------------
(***************************************************************************)
(* An event listener on a fragment is a listener on each of its nodes: on  *)
(* the nodes that are there, and on those that a later commit adds.  React *)
(* tells a fragment of each node that a commit takes from it or gives it.  *)
(* A node that moves isn't told, because it keeps its listener.            *)
(***************************************************************************)
CONSTANTS Fragments, Nodes

VARIABLES
    inside,     \* for each node on the page, the fragments that it is a node of
    mounted,    \* the fragments of the last commit
    listening,  \* the fragments with a listener
    heard,      \* for each fragment, the nodes that have its listener
    stale       \* the nodes that a fragment is about to lose

vars == <<inside, mounted, listening, heard, stale>>

(* A listener belongs on `n` for `f`. *)
Wanted(f) == IF f \in listening THEN {n \in Nodes : f \in inside[n]} ELSE {}
Heard == {pair \in Fragments \X Nodes : pair[2] \in heard[pair[1]]}
Settled == stale = {} /\ \A f \in Fragments : heard[f] = Wanted(f)

Init ==
    /\ mounted \in SUBSET Fragments
    /\ inside \in [Nodes -> SUBSET mounted]
    /\ listening = {}
    /\ heard = [f \in Fragments |-> {}]
    /\ stale = {}

Listen(set) ==
    /\ Settled
    /\ set \in SUBSET mounted
    /\ listening' = listening \cup set
    /\ heard' = [f \in Fragments |-> IF f \in set THEN {n \in Nodes : f \in inside[n]} ELSE heard[f]]
    /\ UNCHANGED <<inside, mounted, stale>>

(* `renewed` are the fragments that go away.  One with the same name may be there afterwards.    *)
(* A node that is made again, or that leaves the fragment, is stale.                               *)
Commit(renewed) ==
    /\ Settled
    /\ mounted' \in SUBSET Fragments
    /\ mounted \ renewed \subseteq mounted'
    /\ inside' \in [Nodes -> SUBSET mounted']
    /\ listening' = listening \ renewed
    /\ stale' \in SUBSET Heard
    /\ \A pair \in Heard :
           pair[1] \in renewed \/ pair[1] \notin inside'[pair[2]] => pair \in stale'
    /\ UNCHANGED heard

(* When React has made a node again, the new one may have got its listener already. *)
Drop(f, n) ==
    /\ <<f, n>> \in stale
    /\ stale' = stale \ {<<f, n>>}
    /\ \/ heard' = [heard EXCEPT ![f] = @ \ {n}]
       \/ n \in Wanted(f) /\ heard' = heard
    /\ UNCHANGED <<inside, mounted, listening>>

Add(f, n) ==
    /\ n \notin heard[f]
    /\ n \in Wanted(f)
    /\ heard' = [heard EXCEPT ![f] = @ \cup {n}]
    /\ UNCHANGED <<inside, mounted, listening, stale>>

Next ==
    \/ \E set \in SUBSET Fragments : Listen(set) \/ Commit(set)
    \/ \E f \in Fragments, n \in Nodes : Drop(f, n) \/ Add(f, n)

Spec == Init /\ [][Next]_vars
FairSpec == Spec /\ WF_vars(\E f \in Fragments, n \in Nodes : Drop(f, n) \/ Add(f, n))
-----------------------------------------------------------------------------
TypeOK ==
    /\ mounted \in SUBSET Fragments
    /\ inside \in [Nodes -> SUBSET Fragments]
    /\ listening \in SUBSET Fragments
    /\ heard \in [Fragments -> SUBSET Nodes]
    /\ stale \in SUBSET (Fragments \X Nodes)

OnlyMounted ==
    /\ listening \subseteq mounted
    /\ \A n \in Nodes : inside[n] \subseteq mounted

(* A listener is where it belongs, or React is about to take it away. *)
HeardIsWanted ==
    /\ stale \subseteq Heard
    /\ \A f \in Fragments, n \in Nodes :
           n \in heard[f] => n \in Wanted(f) \/ <<f, n>> \in stale

(* Once no node waits for its cleanup, a node outside of a fragment never tells it of an event. *)
NoStranger ==
    stale = {} => \A f \in Fragments, n \in Nodes : n \in heard[f] => f \in inside[n]

(* A fragment that nobody listens to stays quiet. *)
Quiet == Settled => \A f \in Fragments \ listening : heard[f] = {}

Settles == []<>Settled

(* A bound for the model checker. *)
NobodyListens == listening = {}
=============================================================================
