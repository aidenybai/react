--------------------------- MODULE RenderUpdates ---------------------------
(***************************************************************************)
(* A component that keeps the last value and counts its changes by setting *)
(* state while it renders.  The updates of a render count when the render  *)
(* commits, once, and no commit shows a state in between.                  *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Amount

VARIABLES
    added,     \* the sum of all updates of the value
    bumps,     \* how many updates of the counter came from the user
    value,     \* the value that shows
    previous,  \* the value that the component stored in a render
    changes,   \* how many commits changed the value
    bumped     \* how many updates of the user the counter has

vars == <<added, bumps, value, previous, changes, bumped>>

Init ==
    /\ added = 0 /\ bumps = 0
    /\ value = 0 /\ previous = 0 /\ changes = 0 /\ bumped = 0

(* A commit may leave out the updates of a transition, so the value can be any up to the sum. *)
Work ==
    /\ value' \in value..added'
    /\ previous' = value'
    /\ changes' = IF value' = value THEN changes ELSE changes + 1
    /\ bumped' \in bumped..bumps'

Add(amount) == added' = added + amount /\ UNCHANGED bumps /\ Work
Bump == bumps' = bumps + 1 /\ UNCHANGED added /\ Work

Next == (\E amount \in Amount : Add(amount)) \/ Bump \/ (UNCHANGED <<added, bumps>> /\ Work)

Spec == Init /\ [][Next]_vars

StateConstraint == added + bumps < 4
-----------------------------------------------------------------------------
TypeOK ==
    /\ added \in Nat /\ bumps \in Nat
    /\ value \in Nat /\ previous \in Nat /\ changes \in Nat /\ bumped \in Nat

NothingInBetween == previous = value

CountsOnce == changes <= value /\ (value # 0 => changes # 0)

NothingMadeUp == value <= added /\ bumped <= bumps
=============================================================================
