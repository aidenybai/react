--------------------------- MODULE ViewTransition ---------------------------
(***************************************************************************)
(* The content of a <ViewTransition> changes in transitions and in urgent  *)
(* updates.  A change in a transition waits until the browser has taken    *)
(* its picture of the old page, and until an animation that runs is over.  *)
(* An urgent update waits for neither.  Each animated change calls one of  *)
(* onEnter, onExit and onUpdate, and what that returns when it is over.    *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Count  \* how many contents there are, besides 0 for no boundary

VARIABLES
    shown,   \* what the page shows
    latest,  \* what was asked for last
    target,  \* what the page will show once the browser has its picture
    phase,   \* the browser: 0 at rest, 1 before its picture, 2 in the animation
    called,  \* the callback of the running animation
    told     \* the callback in the last step: 0 for none, 4 for the end of one

vars == <<shown, latest, target, phase, called, told>>

Contents == 0..Count
None == 0
Enter == 1
Exit == 2
Update == 3
End == 4

Kind(old, new) == IF old = 0 THEN Enter ELSE IF new = 0 THEN Exit ELSE Update

Init ==
    /\ shown = 0
    /\ latest = 0
    /\ target = 0
    /\ phase = 0
    /\ called = None
    /\ told = None

Ask(content) ==
    /\ latest' = content
    /\ told' = None
    /\ UNCHANGED <<shown, target, phase, called>>

(* An animation that hasn't begun is given up, and one that runs goes on. *)
Urge(content) ==
    /\ latest' = content
    /\ shown' = content
    /\ target' = 0
    /\ phase' = IF phase = 1 THEN 0 ELSE phase
    /\ told' = None
    /\ UNCHANGED called

Start ==
    /\ phase = 0
    /\ latest # shown
    /\ target' = latest
    /\ phase' = 1
    /\ told' = None
    /\ UNCHANGED <<shown, latest, called>>

Capture ==
    /\ phase = 1
    /\ shown' = target
    /\ target' = 0
    /\ phase' = 2
    /\ called' = Kind(shown, target)
    /\ told' = called'
    /\ UNCHANGED latest

(* The next change may have been waiting for this. *)
Finish ==
    /\ phase = 2
    /\ \/ phase' = 0 /\ UNCHANGED target
       \/ latest # shown /\ phase' = 1 /\ target' = latest
    /\ called' = None
    /\ told' = End
    /\ UNCHANGED <<shown, latest>>

(* The browser gives up before the animation: the change is made without it. *)
Skip ==
    /\ phase = 1
    /\ shown' = target
    /\ \/ phase' = 0 /\ target' = 0
       \/ latest # target /\ phase' = 1 /\ target' = latest
    /\ told' = None
    /\ UNCHANGED <<latest, called>>

Rest ==
    /\ told' = None
    /\ UNCHANGED <<shown, latest, target, phase, called>>

Next ==
    \/ \E content \in Contents : Ask(content) \/ Urge(content)
    \/ Start
    \/ Capture
    \/ Finish
    \/ Skip
    \/ Rest

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ shown \in Contents
    /\ latest \in Contents
    /\ target \in Contents
    /\ phase \in 0..2
    /\ called \in {None, Enter, Exit, Update}
    /\ told \in {None, Enter, Exit, Update, End}

(* Each animation has a callback, and at rest none is left without its end. *)
CallsWhileAnimating == (phase = 2) <=> (called # None)

(* A callback is called once for an animation, when it begins, and ended once. *)
EndsEach ==
    [][/\ told' \in {Enter, Exit, Update} => phase = 1 /\ phase' = 2 /\ told' = Kind(shown, shown')
       /\ told' = End => phase = 2 /\ phase' < 2]_vars

(* While an animation runs only an urgent update changes the page. *)
NeverInterrupts == [][phase = 2 /\ shown' # shown => latest' = shown']_vars
=============================================================================
