------------------------------ MODULE Gestures ------------------------------
(***************************************************************************)
(* A finger moves the app towards another page.  React draws that page     *)
(* next to the screen for a picture, runs the insertion effects that the   *)
(* picture needs, and takes both away.  The finger goes up near the start, *)
(* and nothing has happened, or near the end, and React shows the new page *)
(* at once.  The page stays when the app has gone there too, and otherwise *)
(* the old one comes back.                                                 *)
(***************************************************************************)
CONSTANTS
    Looks,  \* what tells two pages with the same parts from each other
    Parts   \* the components with an insertion effect

(* Hidden parts may get their styles later than the rest of a page. *)
Page == {page \in [look : Looks, parts : SUBSET Parts, hidden : SUBSET Parts] :
            page.parts \cap page.hidden = {}}
Phases == {"idle", "waiting", "old", "playing", "leaving"}

VARIABLES
    app,       \* the page that the app has gone to
    screen,    \* the page on the screen
    target,    \* the page that the last gesture leads to
    phase,     \* where the gesture is
    pictures,  \* the pages that are drawn for a picture
    styled     \* the parts whose insertion effects run

(* The styles that a set of pages can have. *)
Styles(pages) ==
    {set \in SUBSET Parts :
        /\ UNION {page.parts : page \in pages} \subseteq set
        /\ set \subseteq UNION {page.parts \cup page.hidden : page \in pages}}

vars == <<app, screen, target, phase, pictures, styled>>

Init ==
    /\ app \in Page
    /\ screen = app
    /\ target = app
    /\ phase = "idle"
    /\ pictures = {}
    /\ styled \in Styles({app})

Press(page) ==
    /\ phase = "idle"
    /\ screen = app
    /\ page # app
    /\ target' = page
    /\ phase' = "waiting"
    /\ UNCHANGED <<app, screen, pictures, styled>>

Draw ==
    /\ phase = "waiting"
    /\ phase' = "old"
    /\ pictures' = {target}
    /\ styled' \in Styles({screen, target})
    /\ styled \subseteq styled'
    /\ UNCHANGED <<app, screen, target>>

(* The browser has the picture. *)
Clean ==
    /\ phase = "old"
    /\ phase' = "playing"
    /\ pictures' = {}
    /\ styled' \in Styles({screen})
    /\ styled' \subseteq styled
    /\ UNCHANGED <<app, screen, target>>

LiftNearStart ==
    /\ phase \in {"waiting", "old", "playing"}
    /\ phase' = "idle"
    /\ pictures' = {}
    /\ styled' \in Styles({screen})
    /\ styled' \subseteq styled
    /\ UNCHANGED <<app, screen, target>>

(* React has the new tree, so it shows it at once.  `Settle` brings the page of the app back. *)
LiftNearEnd ==
    /\ phase \in {"old", "playing"}
    /\ phase' = "idle"
    /\ pictures' = {}
    /\ screen' = target
    /\ styled' \in Styles({target})
    /\ UNCHANGED <<app, target>>

(* The app goes to the page when the finger goes up.  React renders once more for that. *)
LiftAndGo ==
    /\ phase \in {"waiting", "playing"}
    /\ phase' = IF phase = "playing" THEN "leaving" ELSE "idle"
    /\ app' = target
    /\ UNCHANGED <<screen, target, pictures, styled>>

Arrive ==
    /\ phase = "leaving"
    /\ phase' = "idle"
    /\ screen' = target
    /\ styled' \in Styles({target})
    /\ UNCHANGED <<app, target, pictures>>

(* Something else changes the page. *)
Go(page) ==
    /\ phase = "idle"
    /\ app' = page
    /\ screen' = page
    /\ styled' \in Styles({page})
    /\ UNCHANGED <<target, phase, pictures>>

Settle ==
    /\ phase = "idle"
    /\ screen # app
    /\ screen' = app
    /\ styled' \in Styles({app})
    /\ UNCHANGED <<app, target, phase, pictures>>

(* React has time for the hidden parts. *)
Prepare ==
    /\ styled' \in Styles({screen} \cup pictures)
    /\ styled \subseteq styled'
    /\ UNCHANGED <<app, screen, target, phase, pictures>>

Next ==
    \/ \E page \in Page : Press(page) \/ Go(page)
    \/ Draw
    \/ Clean
    \/ LiftNearStart
    \/ LiftNearEnd
    \/ LiftAndGo
    \/ Arrive
    \/ Settle
    \/ Prepare

Spec == Init /\ [][Next]_vars
FairSpec == Spec /\ WF_vars(Draw) /\ WF_vars(Clean) /\ WF_vars(Arrive) /\ WF_vars(Settle)
-----------------------------------------------------------------------------
TypeOK ==
    /\ app \in Page
    /\ screen \in Page
    /\ target \in Page
    /\ phase \in Phases
    /\ pictures \in SUBSET Page
    /\ styled \in SUBSET Parts

(* The picture is the page that the finger leads to, and is there only until the browser has it. *)
ShowsTheTarget == pictures = IF phase = "old" THEN {target} ELSE {}

(* What is on the screen or in the picture is styled, and nothing else. *)
StylesWhatIsThere == styled \in Styles({screen} \cup pictures)

(* A gesture touches the screen when it ends, and not before. *)
LeavesTheScreen ==
    /\ phase \in {"waiting", "old", "playing"} => screen = app
    /\ phase = "leaving" => app = target

GestureKeepsTheScreen ==
    [][phase # "idle" /\ phase' # "idle" => screen' = screen]_vars

IsDrawn == phase = "waiting" ~> phase # "waiting"
IsCleaned == pictures # {} ~> pictures = {}
ShowsTheApp == screen # app ~> screen = app
=============================================================================
