---------------------------- MODULE FabricNodes ----------------------------
(***************************************************************************)
(* The nodes that Fabric makes for React Native.  A native thread may read *)
(* a tree that React has handed over at any time, so such a tree never     *)
(* changes: an update makes new nodes for the views that change and for    *)
(* all that are around them, and shares the others.                        *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Tags,  \* the numbers of the views
    Looks  \* what the attributes of a view can be

VARIABLES
    count,   \* how many nodes there are, whose names are 1..count
    nodes,   \* the view, the attributes and the children of each node
    sealed,  \* the nodes that the native side has got
    root,    \* the children of the surface
    screen   \* the nodes of the last tree

vars == <<count, nodes, sealed, root, screen>>

Node == [tag : Tags, look : Looks, kids : SUBSET Nat]
Ids == 1..count

(* `set` is all that is under `top`, each node at one place, and no view is there twice. *)
IsTree(top, set) ==
    /\ top \subseteq set
    /\ \A n \in set : nodes[n].kids \subseteq set
    /\ \A n \in set : n \in top \/ \E p \in set : n \in nodes[p].kids
    /\ \A p, q \in set : p # q => nodes[p].kids \cap nodes[q].kids = {}
    /\ \A p \in set : nodes[p].kids \cap top = {}
    /\ \A p, q \in set : p # q => nodes[p].tag # nodes[q].tag

Init ==
    /\ count = 0
    /\ nodes = <<>>
    /\ sealed = {}
    /\ root = {}
    /\ screen = {}

Make(node) ==
    /\ count' = count + 1
    /\ nodes' = [n \in 1..(count + 1) |-> IF n = count + 1 THEN node ELSE nodes[n]]
    /\ UNCHANGED <<sealed, root, screen>>

(* A new view has a tag that no view has had. *)
Create(tag, look) ==
    /\ \A n \in Ids : nodes[n].tag # tag
    /\ Make([tag |-> tag, look |-> look, kids |-> {}])

(* The clone has the children of the node, or none yet. *)
Clone(n, look, kids) ==
    /\ kids \in {{}, nodes[n].kids}
    /\ Make([tag |-> nodes[n].tag, look |-> look, kids |-> kids])

(* React finishes a node before it puts it into its parent. *)
Append(p, n) ==
    /\ p \notin sealed
    /\ n # p
    /\ \A m \in Ids : p \notin nodes[m].kids
    /\ n \notin nodes[p].kids
    /\ nodes' = [nodes EXCEPT ![p].kids = @ \cup {n}]
    /\ UNCHANGED <<count, sealed, root, screen>>

(* The nodes at or below `top`, of which no one is deeper than `count`. *)
Under(top) ==
    LET down[depth \in 0..count] ==
            IF depth = 0 THEN top
            ELSE down[depth - 1] \cup UNION {nodes[n].kids : n \in down[depth - 1]}
    IN down[count]

Complete(top, set) ==
    /\ root' = top
    /\ screen' = set
    /\ set \subseteq Ids
    /\ IsTree(top, set)
    /\ sealed' = sealed \cup set
    /\ UNCHANGED <<count, nodes>>

Next ==
    \/ \E tag \in Tags, look \in Looks : Create(tag, look)
    \/ \E n \in Ids, look \in Looks : \E kids \in {{}, nodes[n].kids} : Clone(n, look, kids)
    \/ \E p, n \in Ids : Append(p, n)
    \/ \E top \in SUBSET Ids : Complete(top, Under(top))

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ count \in Nat
    /\ nodes \in [Ids -> Node]
    /\ sealed \in SUBSET Ids
    /\ screen \in SUBSET sealed
    /\ root \in SUBSET screen

(* Any nodes have one among them with no child among them, so no node is inside itself. *)
NoCycle ==
    /\ \A n \in Ids : nodes[n].kids \subseteq Ids
    /\ \A set \in SUBSET Ids : set # {} => \E n \in set : nodes[n].kids \cap set = {}

(* All that is in a tree that the native side has is there for good. *)
SealedTogether == \A n \in sealed : nodes[n].kids \subseteq sealed

ScreenIsTree == IsTree(root, screen)

(* Bounds for the model checker. *)
OneNode == count <= 1
ThreeNodes == count <= 3

(* A thread that reads an old tree sees what it was. *)
KeepsOldTrees ==
    [][/\ sealed \subseteq sealed'
       /\ \A n \in sealed : nodes'[n] = nodes[n]]_vars
=============================================================================
