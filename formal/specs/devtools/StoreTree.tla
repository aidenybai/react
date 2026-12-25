----------------------------- MODULE StoreTree -----------------------------
(***************************************************************************)
(* The Components tab as a list. `all` is the forest of components in the   *)
(* order of the page, each with its depth, and roots at depth 0. `rows` is  *)
(* what the list shows: no root, and nothing below a collapsed component.   *)
(* The store has no such list: it finds a row, and the index of a row, with *)
(* the weights of subtrees, and changes only the weights on the path.       *)
(***************************************************************************)
EXTENDS Naturals, Sequences, FiniteSets

CONSTANTS
    Ids,  \* every id that a component can get
    Roots  \* the ids of the roots, which are always there

VARIABLES
    all,        \* the components, parents before children
    collapsed,  \* the ids of the collapsed components
    rows        \* the ids that the list shows

vars == <<all, collapsed, rows>>

Node == [id : Ids, depth : Nat]

(* Whether the component at `i` is inside the one at `j`. *)
Inside(tree, i, j) ==
    /\ j < i
    /\ \A k \in (j + 1)..i : tree[k].depth > tree[j].depth

Used(tree) == {tree[i].id : i \in DOMAIN tree}
Ancestors(tree, i) == {tree[j].id : j \in {k \in DOMAIN tree : Inside(tree, i, k)}}
Content(tree, i) == {tree[j].id : j \in {k \in DOMAIN tree : Inside(tree, k, i)}}

IsRow(tree, closed, i) ==
    /\ tree[i].depth > 0
    /\ Ancestors(tree, i) \cap closed = {}

Rows(tree, closed) ==
    LET list[n \in 0..Len(tree)] ==
            IF n = 0 THEN <<>>
            ELSE IF IsRow(tree, closed, n) THEN Append(list[n - 1], tree[n].id)
            ELSE list[n - 1]
    IN  list[Len(tree)]

(* The last place in the subtree of the component at `i`. *)
IsEnd(tree, i, end) ==
    /\ end \in i..Len(tree)
    /\ \A k \in (i + 1)..end : tree[k].depth > tree[i].depth
    /\ end < Len(tree) => tree[end + 1].depth <= tree[i].depth

Insert(tree, place, node) ==
    [k \in 1..(Len(tree) + 1) |->
        IF k < place THEN tree[k] ELSE IF k = place THEN node ELSE tree[k - 1]]

Cut(tree, from, to) ==
    [k \in 1..(Len(tree) - (to + 1 - from)) |->
        IF k < from THEN tree[k] ELSE tree[k + (to + 1 - from)]]

(* Parents come before children, each id is there once, and roots are roots. *)
IsForest(tree) ==
    /\ \A i, j \in DOMAIN tree : tree[i].id = tree[j].id => i = j
    /\ \A i \in DOMAIN tree : tree[i].depth = 0 <=> tree[i].id \in Roots
    /\ tree # <<>> => tree[1].depth = 0
    /\ \A i \in 1..(Len(tree) - 1) : tree[i + 1].depth <= tree[i].depth + 1
-----------------------------------------------------------------------------
Init ==
    /\ all \in [1..Cardinality(Roots) -> [id : Roots, depth : {0}]]
    /\ Used(all) = Roots
    /\ IsForest(all)
    /\ collapsed = {}
    /\ rows = <<>>

(* A new component is the last child of its parent. *)
Mount(i, id, closed) ==
    /\ i \in DOMAIN all
    /\ id \in Ids \ (Used(all) \cup Roots)
    /\ \E end \in i..Len(all) :
        /\ IsEnd(all, i, end)
        /\ all' = Insert(all, end + 1, [id |-> id, depth |-> all[i].depth + 1])
    /\ collapsed' = IF closed THEN collapsed \cup {id} ELSE collapsed
    /\ rows' = Rows(all', collapsed')

Unmount(i) ==
    /\ i \in DOMAIN all
    /\ all[i].depth > 0
    /\ \E end \in i..Len(all) :
        /\ IsEnd(all, i, end)
        /\ all' = Cut(all, i, end)
    /\ collapsed' = collapsed \cap Used(all')
    /\ rows' = Rows(all', collapsed')

(* Every component keeps its ancestors. Siblings change places. *)
Reorder ==
    /\ all' \in [DOMAIN all -> {all[i] : i \in DOMAIN all}]
    /\ IsForest(all')
    /\ \A i \in DOMAIN all : \E j \in DOMAIN all :
        all'[j] = all[i] /\ Ancestors(all', j) = Ancestors(all, i)
    /\ collapsed' = collapsed
    /\ rows' = Rows(all', collapsed')

Collapse(i) ==
    /\ i \in DOMAIN all
    /\ IsRow(all, collapsed, i)
    /\ all' = all
    /\ collapsed' = collapsed \cup {all[i].id}
    /\ rows' = Rows(all', collapsed')

(* Expanding a component shows it: its ancestors expand too. *)
Expand(i) ==
    /\ i \in DOMAIN all
    /\ all' = all
    /\ collapsed' = collapsed \ (Ancestors(all, i) \cup {all[i].id})
    /\ rows' = Rows(all', collapsed')

Next ==
    \/ \E i \in DOMAIN all, id \in Ids, closed \in BOOLEAN : Mount(i, id, closed)
    \/ \E i \in DOMAIN all : Unmount(i) \/ Collapse(i) \/ Expand(i)
    \/ Reorder

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ all \in Seq(Node)
    /\ collapsed \subseteq Used(all)

Forest == IsForest(all)

ShowsRows == rows = Rows(all, collapsed)

(* An id has one index, so `getIndexOfElementID` can undo `getElementAtIndex`. *)
OneIndex == \A i, j \in DOMAIN rows : rows[i] = rows[j] => i = j
=============================================================================
