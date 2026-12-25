------------------------------ MODULE Suspense ------------------------------
(***************************************************************************)
(* A component that reads the data of a page with `use` inside a Suspense  *)
(* boundary.  An urgent update to a page without data shows the fallback.  *)
(* A transition keeps the page that is there until the next one has data,  *)
(* so it never hides what the user already sees.                           *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Page

VARIABLES
    wanted,  \* the page of the last update
    asked,   \* the pages of all updates so far
    base,    \* the page around the boundary, which needs no data
    shown,   \* the page in the boundary, whose data it shows
    hidden,  \* whether the fallback stands in for it
    loaded   \* the pages that have data

vars == <<wanted, asked, base, shown, hidden, loaded>>

Init ==
    /\ \E page \in Page :
          /\ wanted = page
          /\ asked = {page}
          /\ base = page
          /\ shown = page
          /\ loaded = {page}
    /\ hidden = FALSE

(* React learns that a promise has its data only after it read it once, so the fallback may *)
(* also show for a moment when the data is there.                                           *)
GoUrgently(page) ==
    /\ wanted' = page
    /\ asked' = asked \cup {page}
    /\ base' = page
    /\ \/ page \in loaded /\ shown' = page /\ hidden' = FALSE
       \/ shown' = shown /\ hidden' = TRUE
    /\ UNCHANGED loaded

GoLater(page) ==
    /\ wanted' = page
    /\ asked' = asked \cup {page}
    /\ UNCHANGED <<base, shown, hidden, loaded>>

Load(page) ==
    /\ loaded' = loaded \cup {page}
    /\ UNCHANGED <<wanted, asked, base, shown, hidden>>

(* A commit in the background: all of a page, or the fallback goes away.  A render that was  *)
(* on its way may show an older page before the last one.  While the fallback is there, a    *)
(* transition may also go on to another page that has no data.                               *)
Commit ==
    \/ \E page \in asked \cap loaded :
          /\ base' = page
          /\ shown' = page
          /\ hidden' = FALSE
          /\ UNCHANGED <<wanted, asked, loaded>>
    \/ \E page \in asked :
          /\ hidden
          /\ base' = page
          /\ UNCHANGED <<wanted, asked, shown, hidden, loaded>>

Next ==
    \/ \E page \in Page : GoUrgently(page) \/ GoLater(page) \/ Load(page)
    \/ Commit

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ wanted \in Page
    /\ asked \in SUBSET Page
    /\ base \in Page
    /\ shown \in Page
    /\ hidden \in BOOLEAN
    /\ loaded \in SUBSET Page

OnlyShowsData == shown \in loaded

(* The page around the boundary and the page in it are one. *)
NeverTears == ~hidden => shown = base

(* Only an urgent update hides what is there. *)
TransitionsHideNothing == [][~hidden /\ hidden' => base' = wanted' /\ loaded' = loaded]_vars
=============================================================================
