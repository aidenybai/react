----------------------------- MODULE Hydration ------------------------------
(***************************************************************************)
(* A page from a server with two boundaries.  The code of the second one   *)
(* may come late.  A click hydrates its boundary at once and is handled    *)
(* once.  The pointer enters an element when it is hydrated, also when it  *)
(* was there before.                                                       *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit  \* how many events there are

VARIABLES
    isReady,   \* whether the code of the second boundary is here
    hydrated,  \* the boundaries with event handlers
    pointer,   \* the boundary under the pointer, 0 for none
    entered,   \* the one whose onMouseEnter was called and whose onMouseLeave wasn't
    handled,   \* how many clicks were handled
    lost,      \* how many came to a boundary without its code
    events

vars == <<isReady, hydrated, pointer, entered, handled, lost, events>>

Boundaries == 1..2
CanHydrate(boundary) == boundary = 1 \/ isReady

Init ==
    /\ isReady \in BOOLEAN
    /\ hydrated = {}
    /\ pointer = 0
    /\ entered = 0
    /\ handled = 0
    /\ lost = 0
    /\ events = 0

(* React hydrates some boundaries, and may tell the one under the pointer. *)
Hydrates ==
    /\ hydrated' \in SUBSET {boundary \in Boundaries : CanHydrate(boundary)}
    /\ hydrated \subseteq hydrated'

Tells == entered' = entered \/ (pointer \in hydrated' /\ entered' = pointer)

Click(boundary) ==
    /\ events < Limit
    /\ events' = events + 1
    /\ Hydrates
    /\ IF CanHydrate(boundary)
       THEN boundary \in hydrated' /\ handled' = handled + 1 /\ lost' = lost
       ELSE handled' = handled /\ lost' = lost + 1
    /\ UNCHANGED <<isReady, pointer>>
    /\ Tells

(* What waits may come with the event, so the element may be hydrated just now. *)
Move(to) ==
    /\ events < Limit
    /\ to # pointer
    /\ events' = events + 1
    /\ pointer' = to
    /\ Hydrates
    /\ \/ entered' = to /\ to \in hydrated'
       \/ entered' = 0 /\ to \notin hydrated
    /\ UNCHANGED <<isReady, handled, lost>>

Load == isReady' = TRUE /\ UNCHANGED <<hydrated, pointer, entered, handled, lost, events>>

Work == Hydrates /\ Tells /\ UNCHANGED <<isReady, pointer, handled, lost, events>>

Next ==
    \/ \E boundary \in Boundaries : Click(boundary)
    \/ \E to \in Boundaries \cup {0} : Move(to)
    \/ Load
    \/ Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ isReady \in BOOLEAN
    /\ hydrated \in SUBSET Boundaries
    /\ pointer \in Boundaries \cup {0}
    /\ entered \in Boundaries \cup {0}
    /\ handled \in Nat
    /\ lost \in Nat
    /\ events \in 0..Limit

EntersOnlyThePointer == entered # 0 => entered = pointer /\ entered \in hydrated

WaitsForCode == 2 \in hydrated => isReady

HandlesEachClick == handled + lost <= events

NeverDehydrates == [][hydrated \subseteq hydrated']_vars
=============================================================================
