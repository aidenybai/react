------------------------------- MODULE Lanes -------------------------------
(***************************************************************************)
(* The work of a root.  An update adds a lane.  A render takes lanes: it   *)
(* finishes them, or suspends on data and waits for a ping.  What waits is *)
(* rendered once more to warm up its siblings.                             *)
(***************************************************************************)
EXTENDS Naturals, FiniteSets

CONSTANTS
    Lane,
    IdleLane,
    RetryLane  \* renders the content of a boundary after its fallback

ASSUME IdleLaneType == IdleLane \in Lane
ASSUME RetryLaneType == RetryLane \in Lane

VARIABLES
    pending,    \* lanes with work
    suspended,  \* lanes whose render waits for data
    pinged,     \* suspended lanes that got some data
    warm,       \* suspended lanes whose whole tree was tried
    rendering   \* the lanes of the current render

vars == <<pending, suspended, pinged, warm, rendering>>

Init ==
    /\ pending = {}
    /\ suspended = {}
    /\ pinged = {}
    /\ warm = {}
    /\ rendering = {}

(* React renders idle work only when nothing else is pending. *)
Relevant == IF pending \ {IdleLane} # {} THEN pending \ {IdleLane} ELSE pending
Ready == Relevant \ (suspended \ pinged)

(* The lanes that a render may take. *)
Candidates ==
    IF Relevant \ suspended # {} THEN Relevant \ suspended
    ELSE IF Relevant \cap pinged # {} THEN Relevant \cap pinged
    ELSE Relevant \ warm

(* Any update may unblock what waits.  Idle work can't, as it comes last. *)
Update(lane) ==
    /\ pending' = pending \cup {lane}
    /\ IF lane = IdleLane
       THEN UNCHANGED <<suspended, pinged, warm>>
       ELSE suspended' = {} /\ pinged' = {} /\ warm' = {}
    /\ UNCHANGED rendering

Render ==
    /\ rendering = {}
    /\ rendering' \in (SUBSET Candidates) \ {{}}
    /\ UNCHANGED <<pending, suspended, pinged, warm>>

(* `isWhole` is FALSE when React stopped before it tried the siblings. *)
Suspend(isWhole) ==
    /\ rendering # {}
    /\ suspended' = suspended \cup rendering
    /\ pinged' = pinged \ rendering
    /\ warm' = IF isWhole THEN warm \cup rendering ELSE warm
    /\ rendering' = {}
    /\ UNCHANGED pending

Ping(lanes) ==
    /\ pinged' = pinged \cup (suspended \cap lanes)
    /\ warm' = warm \ lanes
    /\ UNCHANGED <<pending, suspended, rendering>>

(* A commit may unblock what waits.  If it shows a new fallback, it leaves a retry.  React knows *)
(* that this one waits for data, unless there was an update or the retry had other work before.   *)
Finish(hasFallback, isUpdated) ==
    /\ rendering # {}
    /\ LET rest == pending \ rendering
       IN /\ pending' = IF hasFallback THEN rest \cup {RetryLane} ELSE rest
          /\ suspended' = IF hasFallback /\ ~isUpdated /\ RetryLane \notin rest THEN {RetryLane} ELSE {}
    /\ pinged' = {} /\ warm' = {}
    /\ rendering' = {}

Next ==
    \/ \E lane \in Lane : Update(lane)
    \/ Render
    \/ \E isWhole \in BOOLEAN : Suspend(isWhole)
    \/ \E lanes \in SUBSET Lane : Ping(lanes)
    \/ \E hasFallback, isUpdated \in BOOLEAN : Finish(hasFallback, isUpdated)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ pending \in SUBSET Lane
    /\ suspended \in SUBSET pending
    /\ pinged \in SUBSET suspended
    /\ warm \in SUBSET suspended
    /\ rendering \in SUBSET pending

(* React has nothing to render only when all that it could render waits for data and is warm. *)
NothingIsForgotten == Candidates = {} => Relevant \subseteq (suspended \ pinged) \cap warm

(* Warming up never delays lanes that can make progress. *)
ReadyComesFirst == Ready # {} => Candidates # {} /\ Candidates \subseteq Ready
=============================================================================
