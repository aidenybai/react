--------------------------- MODULE SuspenseReveal ---------------------------
(***************************************************************************)
(* A Suspense boundary whose content reads data for each new version. An   *)
(* urgent update to a version without data replaces the content with the   *)
(* fallback, and a transition never does: the old content stays until the  *)
(* new one is ready. The content never shows without its data, never goes   *)
(* back to an older version, and when all data is there it shows the last  *)
(* one.                                                                    *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit  \* how many updates there are

VARIABLES
    last,     \* the last version that an update asked for
    urgent,   \* the last one that an urgent update asked for
    loaded,   \* the versions whose data is there
    version,  \* the version of the content on the page
    isHidden  \* whether the fallback is in its place

vars == <<last, urgent, loaded, version, isHidden>>

Init ==
    /\ last = 0
    /\ urgent = 0
    /\ loaded = {0}
    /\ version = 0
    /\ isHidden = FALSE

Update(isUrgent) ==
    /\ last < Limit
    /\ last' = last + 1
    /\ urgent' = IF isUrgent THEN last' ELSE urgent
    /\ UNCHANGED <<loaded, version, isHidden>>

Load(wanted) ==
    /\ wanted \in 1..last
    /\ loaded' = loaded \cup {wanted}
    /\ UNCHANGED <<last, urgent, version, isHidden>>

(***************************************************************************)
(* A commit of the content, or of the fallback for an urgent update that   *)
(* has no data yet, or of both right after each other. The content can     *)
(* lack an update that came after its render: React holds a commit back    *)
(* when a fallback has just appeared.                                      *)
(***************************************************************************)
Commit(wanted, hides) ==
    /\ wanted \in loaded
    /\ version <= wanted
    /\ IF hides
       THEN \E missing \in 1..urgent : wanted < missing /\ missing \notin loaded
       ELSE isHidden => version < wanted
    /\ version' = wanted
    /\ isHidden' = hides
    /\ UNCHANGED <<last, urgent, loaded>>

Next ==
    \/ \E isUrgent \in BOOLEAN : Update(isUrgent)
    \/ \E wanted \in 0..Limit : Load(wanted) \/ \E hides \in BOOLEAN : Commit(wanted, hides)

Spec ==
    /\ Init
    /\ [][Next]_vars
    /\ \A wanted \in 0..Limit : WF_vars(Load(wanted))
    /\ WF_vars(Commit(last, FALSE))
-----------------------------------------------------------------------------
TypeOK ==
    /\ last \in 0..Limit
    /\ urgent \in 0..last
    /\ loaded \subseteq 0..last
    /\ version \in 0..last
    /\ isHidden \in BOOLEAN

NeverShowsWithoutData == version \in loaded

(* The fallback is there for an urgent update, and not for a transition. *)
HidesForUrgentUpdates == isHidden => version < urgent

NeverHidesForATransition == [][isHidden' /\ ~isHidden => version < urgent]_vars

Settles == <>[](version = last /\ ~isHidden)
=============================================================================
