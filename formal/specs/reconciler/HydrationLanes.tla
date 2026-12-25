--------------------------- MODULE HydrationLanes ---------------------------
(***************************************************************************)
(* A page from the server whose content waits for its code.  React has to  *)
(* hydrate the content before an update may change it.  Only an urgent     *)
(* update gives up the content of the server, for a fallback or for new    *)
(* content.                                                                *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit

VARIABLES
    updates,  \* how many updates there were
    urgent,   \* whether one of them can't wait
    loaded,   \* whether the code is there
    shown,    \* the update that the page shows
    content   \* "server" before it is hydrated, then "client", or "fallback"

vars == <<updates, urgent, loaded, shown, content>>

Init ==
    /\ updates = 0 /\ urgent = FALSE /\ loaded = FALSE
    /\ shown = 0 /\ content = "server"

Work ==
    \/ UNCHANGED <<shown, content>>
    \/ /\ loaded'
       /\ content' = "client"
       /\ shown' \in shown..updates'
    \/ /\ urgent' /\ ~loaded'
       /\ content' = "fallback"
       /\ shown' \in shown..updates'

Update(isUrgent) ==
    /\ updates < Limit
    /\ updates' = updates + 1
    /\ urgent' = (urgent \/ isUrgent)
    /\ UNCHANGED loaded
    /\ Work

(* The code may come when the page waits for nothing else, so it can show at once. *)
Load == loaded' = TRUE /\ UNCHANGED <<updates, urgent>> /\ Work

Next ==
    \/ \E isUrgent \in BOOLEAN : Update(isUrgent)
    \/ Load
    \/ UNCHANGED <<updates, urgent, loaded>> /\ Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ updates \in Nat /\ shown \in 0..updates
    /\ urgent \in BOOLEAN /\ loaded \in BOOLEAN
    /\ content \in {"server", "client", "fallback"}

(* The content of the server never stands next to newer props. *)
ServerContentIsOld == content = "server" => shown = 0

FallbackIsUrgent == content = "fallback" => urgent

ClientNeedsCode == content = "client" => loaded

(* Without an urgent update, the page waits for the code. *)
WaitsForCode == ~urgent /\ ~loaded => shown = 0 /\ content = "server"
=============================================================================
