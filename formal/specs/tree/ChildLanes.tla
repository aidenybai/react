----------------------------- MODULE ChildLanes -----------------------------
(***************************************************************************)
(* How React finds updates without a visit to each component. A component  *)
(* keeps the events that it has to render (`lanes`), and those of all the  *)
(* components below it (`childLanes`). A render starts at the root and     *)
(* skips the children of a component that has none below it. No update is  *)
(* lost by that, and an event that updates many components shows in all of *)
(* them at once, for any tree and any order of events and renders.          *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Count,  \* components in the tree
    Event   \* events that update them

Node == 1..Count

VARIABLES
    parent,  \* the parent of each component but the first, which is the root
    sent,    \* the components that each event updated, or none before it
    own,     \* the events that a component has to render
    below,   \* the events that some component below it has to render
    shown    \* the events that a component shows

vars == <<parent, sent, own, below, shown>>

(* A parent comes before its children, as in the order of the first render. *)
Tree == {up \in [Node -> 0..Count] : \A node \in Node : up[node] < node /\ (node # 1 => up[node] # 0)}

Children(node) == {child \in Node : parent[child] = node}

Init ==
    /\ parent \in Tree
    /\ sent = [event \in Event |-> {}]
    /\ own = [node \in Node |-> {}]
    /\ below = [node \in Node |-> {}]
    /\ shown = [node \in Node |-> {}]

(* The components on the paths from the updated ones to the root. *)
IsPath(path, nodes) ==
    /\ path \subseteq Node
    /\ \A node \in Node :
         node \in path <=> \E child \in Children(node) : child \in nodes \/ child \in path

Dispatch(event, nodes) ==
    /\ sent[event] = {}
    /\ sent' = [sent EXCEPT ![event] = nodes]
    /\ own' = [node \in Node |-> IF node \in nodes THEN own[node] \cup {event} ELSE own[node]]
    /\ \E path \in SUBSET Node :
         /\ IsPath(path, nodes)
         /\ below' = [node \in Node |->
                         IF node \in path THEN below[node] \cup {event} ELSE below[node]]
    /\ UNCHANGED <<parent, shown>>

(* The components that a render of `events` visits. *)
IsVisited(visited, events) ==
    /\ visited \subseteq Node
    /\ \A node \in Node :
         node \in visited <=>
             node = 1 \/ (parent[node] \in visited /\ below[parent[node]] \cap events # {})

Commit(events) ==
    /\ \E visited \in SUBSET Node :
         /\ IsVisited(visited, events)
         /\ own' = [node \in Node |->
                       IF node \in visited THEN own[node] \ events ELSE own[node]]
         /\ shown' = [node \in Node |->
                         IF node \in visited THEN shown[node] \cup (own[node] \cap events)
                         ELSE shown[node]]
         /\ below' \in [Node -> SUBSET Event]
         /\ \A node \in Node :
              below'[node] =
                IF node \in visited /\ below[node] \cap events # {}
                THEN {event \in Event : \E child \in Children(node) :
                                          event \in own'[child] \cup below'[child]}
                ELSE below[node]
    /\ UNCHANGED <<parent, sent>>

Next ==
    \/ \E event \in Event, nodes \in (SUBSET Node) \ {{}} : Dispatch(event, nodes)
    \/ \E events \in (SUBSET Event) \ {{}} : Commit(events)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ parent \in Tree
    /\ sent \in [Event -> SUBSET Node]
    /\ own \in [Node -> SUBSET Event]
    /\ below \in [Node -> SUBSET Event]
    /\ shown \in [Node -> SUBSET Event]

(* `childLanes` never misses work. *)
Covers ==
    \A child \in Node \ {1} : own[child] \cup below[child] \subseteq below[parent[child]]

NothingIsLost ==
    \A event \in Event, node \in Node :
        node \in sent[event] <=> event \in own[node] \cup shown[node]

ShowsOnce == \A node \in Node : own[node] \cap shown[node] = {}

(* No screen has an event in one component and not yet in another. *)
NeverTears ==
    \A event \in Event :
        \/ \A node \in sent[event] : event \in shown[node]
        \/ \A node \in sent[event] : event \notin shown[node]
=============================================================================
