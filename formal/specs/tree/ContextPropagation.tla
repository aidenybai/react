------------------------- MODULE ContextPropagation -------------------------
(***************************************************************************)
(* How a change of a context reaches the components that read it. React    *)
(* doesn't look for all of them: where a render would stop, it marks the   *)
(* first reader on each path, and the render that reaches this reader      *)
(* looks further. Below a boundary that the render hides it can't rely on  *)
(* that, since no render gets there, so it marks every reader. This is     *)
(* enough for any tree: on the screen, each reader has the value of the    *)
(* nearest provider above it.                                              *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Count,     \* components in the tree
    Provides,  \* the components that provide the context
    Reads,     \* the components that read it
    Value      \* values of the context

Node == 1..Count
Default == CHOOSE value \in Value : TRUE

VARIABLES
    above,   \* the components above each one. Those above have smaller numbers
    value,   \* what each component provides
    hidden,  \* the boundaries whose content is hidden
    seen,    \* the value with which each component rendered
    owed     \* the readers that are marked for a later render

vars == <<above, value, hidden, seen, owed>>

IsTree(up) ==
    \A node \in Node :
        /\ \A other \in up[node] : other < node
        /\ node # 1 => 1 \in up[node]
        /\ \A other \in up[node] : up[other] = {third \in up[node] : third < other}

(* The value of the nearest provider above. *)
IsNearest(provider, node) ==
    /\ provider \in above[node] \cap Provides
    /\ \A other \in above[node] \cap Provides : other <= provider
IsCurrent(shown, node, values) ==
    \/ \E provider \in Node : IsNearest(provider, node) /\ shown = values[provider]
    \/ above[node] \cap Provides = {} /\ shown = Default

IsHidden(node, boundaries) == above[node] \cap boundaries # {}

Init ==
    /\ above \in [Node -> SUBSET Node]
    /\ IsTree(above)
    /\ value = [node \in Node |-> Default]
    /\ hidden = {}
    /\ seen = [node \in Node |-> Default]
    /\ owed = {}

(* The readers that a change of `changed` concerns. *)
Affected(changed) == {node \in Reads : above[node] \cap changed # {}}

(* What the render finds below `node`, where it would stop otherwise. *)
FindsWork(node, updated, changed) ==
    \E other \in Node :
        /\ node \in above[other]
        /\ \/ other \in updated \cup owed
           \/ /\ other \in Affected(changed)
              /\ \A between \in above[other] :
                   node \in above[between] => between \notin Affected(changed)

(***************************************************************************)
(* A render of the components `updated`, which are the only ones whose     *)
(* value or boundary changes. `visited` are those it gets to, `rendered`   *)
(* those whose function it calls.                                          *)
(***************************************************************************)
IsRender(visited, rendered, updated, changed) ==
    /\ \A node \in Node :
         node \in visited <=>
             \/ node = 1
             \/ \E parent \in visited \ hidden' :
                  /\ parent \in above[node]
                  /\ \A other \in above[node] : other <= parent
                  /\ parent \in rendered \/ FindsWork(parent, updated, changed)
    /\ rendered = visited \cap (updated \cup owed \cup Affected(changed))

Commit(updated) ==
    /\ value' \in [Node -> Value]
    /\ hidden' \in SUBSET Node
    /\ UNCHANGED above
    /\ LET changed == {node \in Node : value'[node] # value[node]} IN
         /\ changed \subseteq updated \cap Provides
         /\ \A node \in Node : (node \in hidden) # (node \in hidden') => node \in updated
         /\ \A node \in updated : ~IsHidden(node, hidden')
         /\ \E visited, rendered \in SUBSET Node :
              /\ IsRender(visited, rendered, updated, changed)
              /\ seen' \in [Node -> Value]
              /\ \A node \in Node :
                   IF node \in rendered \cap Reads THEN IsCurrent(seen'[node], node, value')
                   ELSE seen'[node] = seen[node]
              (* A mark of a reader that has the right value makes no difference. *)
              /\ \E marks \in SUBSET Node :
                   /\ \A node \in marks : IsCurrent(seen'[node], node, value')
                   /\ owed' = ((owed \cup Affected(changed)) \ rendered) \ marks

(* A render of `nodes`, which are hidden, before they are shown. They can hide more. *)
Prerender(nodes) ==
    /\ \A node \in nodes : IsHidden(node, hidden)
    /\ value' \in [Node -> Value]
    /\ seen' \in [Node -> Value]
    /\ LET changed == {node \in Node : value'[node] # value[node]} IN
         /\ changed \subseteq nodes \cap Provides
         /\ \A node \in Node :
              IF node \in nodes \cap Reads THEN IsCurrent(seen'[node], node, value')
              ELSE seen'[node] = seen[node]
         /\ \E marks \in SUBSET Node :
              /\ \A node \in marks : IsCurrent(seen'[node], node, value')
              /\ owed' = ((owed \cup Affected(changed)) \ nodes) \ marks
    /\ hidden' \in SUBSET Node
    /\ \A node \in Node : (node \in hidden) # (node \in hidden') => node \in nodes
    /\ UNCHANGED above

Next ==
    \/ \E updated \in SUBSET Node : Commit(updated)
    \/ \E nodes \in SUBSET Node : Prerender(nodes)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ above \in [Node -> SUBSET Node]
    /\ IsTree(above)
    /\ value \in [Node -> Value]
    /\ hidden \in SUBSET Node
    /\ seen \in [Node -> Value]
    /\ owed \in SUBSET Node

(* No reader on the screen has an old value. *)
NeverStale ==
    \A node \in Reads : ~IsHidden(node, hidden) => IsCurrent(seen[node], node, value)

(* A hidden reader with an old value renders before it is shown. *)
RemembersTheRest == \A node \in Reads : node \in owed \/ IsCurrent(seen[node], node, value)

OwesOnlyHidden == \A node \in owed : IsHidden(node, hidden)
=============================================================================
