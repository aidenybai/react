----------------------------- MODULE Operations -----------------------------
(***************************************************************************)
(* The protocol between the page and the store of DevTools. A tree is the   *)
(* set of the places of its components, such as "0App.1Child", so another   *)
(* order of siblings is another tree. Each commit that changes the tree     *)
(* sends what it removes and adds, and the store applies the messages later *)
(* and one by one. The store always has the tree of some earlier commit,    *)
(* and once no message is on its way, it has the tree of the page.          *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS
    Trees,  \* the trees that the page can have
    Limit   \* how many messages may be on their way

VARIABLES
    page,       \* the tree of the last commit, through the component filters
    wire,       \* the messages on their way, oldest first
    store,      \* the tree of the store
    connected   \* whether DevTools is open

vars == <<page, wire, store, connected>>

Change(old, new) == [removed |-> old \ new, added |-> new \ old]
Apply(tree, change) == (tree \ change.removed) \cup change.added

Init ==
    /\ page \in Trees
    /\ wire = IF page = {} THEN <<>> ELSE <<Change({}, page)>>
    /\ store = {}
    /\ connected = FALSE

(* The backend keeps the messages until DevTools opens. A commit that *)
(* changes nothing is silent.                                         *)
Commit(new) ==
    /\ Len(wire) < Limit
    /\ page' = new
    /\ wire' = IF new # page THEN Append(wire, Change(page, new)) ELSE wire
    /\ UNCHANGED <<store, connected>>

Connect ==
    /\ ~connected
    /\ connected' = TRUE
    /\ UNCHANGED <<page, wire, store>>

(* Other filters show another tree of the same page. The backend removes all *)
(* components and adds them again in one message, even when none changes.    *)
Filter(new) ==
    /\ connected
    /\ Len(wire) < Limit
    /\ page # {}
    /\ new # {}
    /\ page' = new
    /\ wire' = Append(wire, Change(page, new))
    /\ UNCHANGED <<store, connected>>

Receive ==
    /\ connected
    /\ wire # <<>>
    /\ store' = Apply(store, Head(wire))
    /\ wire' = Tail(wire)
    /\ UNCHANGED <<page, connected>>

Next == (\E new \in Trees : Commit(new) \/ Filter(new)) \/ Connect \/ Receive

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
Arrives == wire = <<>> => store = page

(* No message removes what isn't there, or adds what is. *)
Exact ==
    wire # <<>> => /\ Head(wire).removed \subseteq store
                   /\ Head(wire).added \cap store = {}
=============================================================================
