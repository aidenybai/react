------------------------------ MODULE Refresh ------------------------------
(***************************************************************************)
(* Fast Refresh for a root with one component that has state. An edit       *)
(* defines a version of the component, and a refresh puts all new versions   *)
(* on the screen. State survives when no version since the last refresh      *)
(* changed the hooks. A version that throws takes the root down, and the     *)
(* next refresh with one that works brings it back. A root that the page     *)
(* removed stays away.                                                       *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS
    Edits,  \* how many edits there are
    Clicks  \* how high the state goes

VARIABLES
    current,  \* the version that new renders use
    pending,  \* the versions since the last refresh, oldest first
    wanted,   \* whether the page has the root rendered
    root,     \* what became of it
    count     \* the state of the component

vars == <<current, pending, wanted, root, count>>

Version == [number : Nat, hooks : {"x", "y"}, throws : BOOLEAN]
Last == IF pending = <<>> THEN current ELSE pending[Len(pending)]

Shown(version) == IF version.throws THEN "failed" ELSE "alive"

Init ==
    /\ current = [number |-> 0, hooks |-> "x", throws |-> FALSE]
    /\ pending = <<>>
    /\ wanted = TRUE
    /\ root = "alive"
    /\ count = 0

Edit(hooks, throws) ==
    /\ Last.number < Edits
    /\ pending' = Append(pending, [number |-> Last.number + 1, hooks |-> hooks, throws |-> throws])
    /\ UNCHANGED <<current, wanted, root, count>>

SameHooks == \A i \in DOMAIN pending : pending[i].hooks = current.hooks

Refresh ==
    /\ pending # <<>>
    /\ current' = Last
    /\ pending' = <<>>
    /\ root' = IF wanted THEN Shown(Last) ELSE "none"
    /\ count' = IF root = "alive" /\ root' = "alive" /\ SameHooks THEN count ELSE 0
    /\ UNCHANGED wanted

Click ==
    /\ root = "alive"
    /\ count < Clicks
    /\ count' = count + 1
    /\ UNCHANGED <<current, pending, wanted, root>>

Remove ==
    /\ wanted
    /\ wanted' = FALSE
    /\ root' = "none"
    /\ count' = 0
    /\ UNCHANGED <<current, pending>>

(* A render of a root that failed is a new attempt too. *)
Render ==
    /\ root # "alive"
    /\ wanted' = TRUE
    /\ root' = Shown(current)
    /\ count' = 0
    /\ UNCHANGED <<current, pending>>

Next ==
    \/ \E hooks \in {"x", "y"}, throws \in BOOLEAN : Edit(hooks, throws)
    \/ Refresh \/ Click \/ Remove \/ Render

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ current \in Version
    /\ pending \in Seq(Version)
    /\ wanted \in BOOLEAN
    /\ count \in 0..Clicks

(* What the page rendered is on the screen, unless the code of now throws. *)
FollowsTheCode == root = IF wanted THEN Shown(current) ELSE "none"

NoStateWithoutRoot == root # "alive" => count = 0
=============================================================================
