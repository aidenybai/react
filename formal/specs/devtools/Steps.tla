-------------------------------- MODULE Steps --------------------------------
(***************************************************************************)
(* The steps of a page in the Suspense tab of DevTools: the page, then each *)
(* boundary, in the order in which they appear. One step is selected, and   *)
(* DevTools suspends the boundaries after it. Until the user moves, the     *)
(* selection follows the last step.                                         *)
(***************************************************************************)
EXTENDS Integers

CONSTANTS
    Page,  \* the step before all boundaries
    Limit  \* the last boundary that mounts

Ids == Page..Limit

VARIABLES
    steps,
    used,      \* the last boundary that mounted. Boundaries mount in order.
    selected,
    isPlaying,
    follows

vars == <<steps, used, selected, isPlaying, follows>>

First(set) == CHOOSE id \in set : \A other \in set : id <= other
Last(set) == CHOOSE id \in set : \A other \in set : other <= id
Before(id) == {other \in steps : other < id}
After(id) == {other \in steps : other > id}

Init ==
    /\ steps = {Page}
    /\ used = Page
    /\ selected = Page
    /\ isPlaying = FALSE
    /\ follows = TRUE

Mount ==
    /\ used < Limit
    /\ used' = used + 1
    /\ steps' = steps \cup {used + 1}
    /\ selected' = IF follows THEN used + 1 ELSE selected
    /\ UNCHANGED <<isPlaying, follows>>

Unmount(id) ==
    /\ id \in steps \ {Page}
    /\ steps' = steps \ {id}
    /\ selected' = IF follows THEN Last(steps \ {id})
                   ELSE IF selected = id THEN Page
                   ELSE selected
    /\ UNCHANGED <<used, isPlaying, follows>>

(* What the user does stops the player. *)
Move(id) ==
    /\ selected' = id
    /\ isPlaying' = FALSE
    /\ follows' = FALSE
    /\ UNCHANGED <<steps, used>>

GoTo(id) == id \in steps /\ Move(id)

GoBack == Before(selected) # {} /\ Move(Last(Before(selected)))
GoOn == After(selected) # {} /\ Move(First(After(selected)))

(* A double click shows a boundary, or goes to the step before it. *)
Toggle(id) ==
    /\ id \in steps
    /\ Move(IF id = Page \/ selected < id THEN id ELSE Last(Before(id)))

Play ==
    /\ isPlaying \/ steps # {Page}
    /\ isPlaying' = ~isPlaying
    /\ selected' = IF ~isPlaying /\ After(selected) = {} THEN Page ELSE selected
    /\ follows' = FALSE
    /\ UNCHANGED <<steps, used>>

Tick ==
    /\ isPlaying
    /\ After(selected) # {}
    /\ selected' = First(After(selected))
    /\ isPlaying' = (After(selected') # {})
    /\ UNCHANGED <<steps, used, follows>>

Next ==
    \/ Mount
    \/ \E id \in Ids : Unmount(id) \/ GoTo(id) \/ Toggle(id)
    \/ GoBack
    \/ GoOn
    \/ Play
    \/ Tick

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ steps \in SUBSET Ids
    /\ used \in Ids
    /\ selected \in Ids
    /\ isPlaying \in BOOLEAN
    /\ follows \in BOOLEAN
    /\ \A id \in steps : id <= used

(* The selected step is one of the timeline, which starts with the page. *)
SelectsStep == Page \in steps /\ selected \in steps

(* New boundaries stay visible until the user moves. *)
FollowsEnd == follows => ~isPlaying /\ After(selected) = {}
=============================================================================
