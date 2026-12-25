----------------------------- MODULE HeldCommit -----------------------------
(***************************************************************************)
(* A page with an image.  A transition to a page whose image isn't there   *)
(* waits with its commit until the image loads.  An urgent update doesn't  *)
(* wait.                                                                   *)
(***************************************************************************)
CONSTANT Page

VARIABLES
    asked,   \* the pages of all updates so far
    wanted,  \* the page of the last one
    shown,   \* the page on the screen
    urgent,  \* the page of the last urgent update
    loaded,  \* the pages whose image is there
    held     \* whether a finished tree waits for its image

vars == <<asked, wanted, shown, urgent, loaded, held>>

Init ==
    /\ \E page \in Page :
          /\ wanted = page
          /\ shown = page
          /\ urgent = page
          /\ asked = {page}
          /\ loaded = {page}
    /\ held = FALSE

(* An urgent update shows at once.  The tree that waited is of no use after that. *)
GoUrgently(page) ==
    /\ asked' = asked \cup {page}
    /\ wanted' = page
    /\ shown' = page
    /\ urgent' = page
    /\ held' = FALSE
    /\ UNCHANGED loaded

GoLater(page) ==
    /\ asked' = asked \cup {page}
    /\ wanted' = page
    /\ held' \in BOOLEAN
    /\ UNCHANGED <<shown, urgent, loaded>>

(* The load of an image commits the tree that waits for it. *)
Load(page) ==
    /\ loaded' = loaded \cup {page}
    /\ UNCHANGED <<asked, wanted, urgent>>
    /\ \/ UNCHANGED shown /\ held' \in {FALSE, held}
       \/ held /\ shown' \in asked \cap loaded' /\ held' = FALSE

(* A task commits a page whose image is there, or holds back a finished tree. *)
Work ==
    /\ UNCHANGED <<asked, wanted, urgent, loaded>>
    /\ \/ shown' \in asked \cap loaded /\ held' = FALSE
       \/ shown' = shown /\ held' \in BOOLEAN

Next ==
    \/ \E page \in Page : GoUrgently(page) \/ GoLater(page) \/ Load(page)
    \/ Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ asked \in SUBSET Page
    /\ wanted \in asked
    /\ shown \in asked
    /\ urgent \in asked
    /\ loaded \in SUBSET Page
    /\ held \in BOOLEAN

(* Only an urgent update shows a page without its image. *)
WaitsForTheImage == shown \in loaded \/ shown = urgent

(* A page never gives way to one that nobody asked for, and no commit takes an image away. *)
KeepsTheImage == [][shown' \notin loaded' /\ shown \in loaded => shown' = urgent' /\ urgent' = wanted']_vars
=============================================================================
