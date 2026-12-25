------------------------------ MODULE Effects ------------------------------
(***************************************************************************)
(* The effects of components that commit after commit mount, change, hide,  *)
(* show and delete.  Each step runs one cleanup or one setup.  An effect    *)
(* stops before it starts again, and:                                      *)
(*                                                                         *)
(*   - no layout or passive effect of a commit starts before the last      *)
(*     cleanup of its kind,                                                 *)
(*   - an insertion effect that changes stops and starts at one component  *)
(*     at a time,                                                          *)
(*   - effects start in the order of the components, children first,       *)
(*   - insertion effects come before layout effects, and those before      *)
(*     passive effects,                                                    *)
(*   - a hidden component has insertion effects only.                      *)
(***************************************************************************)
EXTENDS Integers

CONSTANT Count  \* how many components there are

(* A component has the number of its place in the order of React: children, then parents. *)
Comps == 1..Count

Kinds == {"insertion", "layout", "passive"}
Modes == {"gone", "hidden", "shown"}
Deps == {0, 1}   \* what an effect depends on
None == -1       \* what an effect that doesn't run has
Nobody == 0

VARIABLES
    tree,     \* the tree of the last commit
    running,  \* for each effect, the value that its setup ran with, or None
    fresh,    \* the effects that started since the last commit
    turn      \* the component whose insertion effect is about to start again

vars == <<tree, running, fresh, turn>>

Node == [mode : Modes, dep : Deps]

(* What the effect of a component in state `node` should have. *)
Wanted(kind, node) ==
    IF node.mode = "gone" \/ (node.mode = "hidden" /\ kind # "insertion")
    THEN None
    ELSE node.dep

Stale(kind, c) == running[kind][c] # None /\ running[kind][c] # Wanted(kind, tree[c])
Missing(kind, c) == running[kind][c] = None /\ Wanted(kind, tree[c]) # None
Settled(kind) == \A c \in Comps : running[kind][c] = Wanted(kind, tree[c])

(* The kinds of effects that run before those of `kind`. *)
Earlier(kind) ==
    IF kind = "insertion" THEN {}
    ELSE IF kind = "layout" THEN {"insertion"}
    ELSE {"insertion", "layout"}

(* Any tree whose effects have run. *)
Init ==
    /\ tree \in [Comps -> Node]
    /\ running = [kind \in Kinds |-> [c \in Comps |-> Wanted(kind, tree[c])]]
    /\ fresh = {}
    /\ turn = Nobody

(* React runs every effect of a commit, the passive ones too, before the next commit. *)
Commit ==
    /\ \A kind \in Kinds : Settled(kind)
    /\ turn = Nobody
    /\ tree' \in [Comps -> Node]
    /\ fresh' = {}
    /\ UNCHANGED <<running, turn>>

(* A layout effect stops in the same pass as the insertion effects, so it doesn't wait for them. *)
Stop(kind, c) ==
    /\ Stale(kind, c)
    /\ turn = Nobody
    /\ kind = "passive" => Settled("insertion") /\ Settled("layout")
    /\ kind = "insertion" /\ Wanted(kind, tree[c]) # None =>
           \A d \in Comps : d < c => running[kind][d] = Wanted(kind, tree[d])
    /\ running' = [running EXCEPT ![kind] = [@ EXCEPT ![c] = None]]
    /\ turn' = IF kind = "insertion" /\ Wanted(kind, tree[c]) # None THEN c ELSE Nobody
    /\ UNCHANGED <<tree, fresh>>

Start(kind, c) ==
    /\ Missing(kind, c)
    /\ turn \in {Nobody, c}
    /\ \A earlier \in Earlier(kind) : Settled(earlier)
    /\ kind # "insertion" => \A d \in Comps : ~Stale(kind, d)
    /\ \A d \in Comps : d < c => running[kind][d] = Wanted(kind, tree[d])
    /\ running' = [running EXCEPT ![kind] = [@ EXCEPT ![c] = Wanted(kind, tree[c])]]
    /\ fresh' = fresh \cup {<<kind, c>>}
    /\ turn' = Nobody
    /\ UNCHANGED tree

Next ==
    \/ Commit
    \/ \E kind \in Kinds, c \in Comps : Stop(kind, c) \/ Start(kind, c)

Spec == Init /\ [][Next]_vars
FairSpec ==
    /\ Spec
    /\ WF_vars(\E kind \in Kinds, c \in Comps : Stop(kind, c) \/ Start(kind, c))
-----------------------------------------------------------------------------
TypeOK ==
    /\ tree \in [Comps -> Node]
    /\ running \in [Kinds -> [Comps -> Deps \cup {None}]]
    /\ fresh \in SUBSET (Kinds \X Comps)
    /\ turn \in Comps \cup {Nobody}

(* An effect that started in this commit has the value of this commit. *)
FreshIsCurrent ==
    \A kind \in Kinds, c \in Comps :
        <<kind, c>> \in fresh => running[kind][c] = Wanted(kind, tree[c]) /\ running[kind][c] # None

(* No setup sees a layout or a passive effect that is about to be cleaned up. *)
CleanupsFirst ==
    \A kind \in {"layout", "passive"}, c, d \in Comps : <<kind, c>> \in fresh => ~Stale(kind, d)

(* While a component is between a cleanup and a setup of its insertion effect, no other is. *)
OneAtATime == turn # Nobody => Missing("insertion", turn)

(* Once a passive effect starts, every other effect of the commit has started. *)
PassiveLast ==
    \A c \in Comps : <<"passive", c>> \in fresh => Settled("insertion") /\ Settled("layout")

(* When an effect starts, the effects of its kind that come before it are up to date. *)
ChildrenFirst ==
    \A kind \in Kinds, c, d \in Comps :
        <<kind, c>> \in fresh /\ d < c => running[kind][d] = Wanted(kind, tree[d])

LayoutAfterInsertion ==
    \A c \in Comps : <<"layout", c>> \in fresh => Settled("insertion")

(* Once all has settled, a hidden component runs its insertion effect only. *)
HiddenIsQuiet ==
    (\A kind \in Kinds : Settled(kind)) =>
        \A c \in Comps :
            tree[c].mode # "shown" => running["layout"][c] = None /\ running["passive"][c] = None

(* Every effect of a commit runs in the end. *)
Settles == []<>(\A kind \in Kinds : Settled(kind))
=============================================================================
