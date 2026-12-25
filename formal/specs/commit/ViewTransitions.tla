-------------------------- MODULE ViewTransitions --------------------------
(***************************************************************************)
(* Commits that the browser animates.  React names the boundaries of the   *)
(* old tree, lets the browser take a picture, changes the tree, names the  *)
(* boundaries that have changed, and tells each what happened to it.       *)
(* Updates that come meanwhile wait for the end, but an urgent one skips   *)
(* the animation.                                                          *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Boundaries,
    Places,     \* how many places there are for a boundary
    Limit       \* how many versions of the tree there are

(* A boundary is at a place with some content, or at none. *)
Gone == [at |-> 0, look |-> 0]
Spot == {Gone} \cup [at : 1..Places, look : {0, 1}]
Tree == [Boundaries -> Spot]
Blank == [b \in Boundaries |-> Gone]
Versions == 1..Limit
Phases == {"idle", "old", "new", "playing"}
Happenings == {"none", "enter", "exit", "share", "update"}

VARIABLES
    trees,   \* the tree of each version, blank for one that isn't there yet
    last,    \* the version of the last update
    shown,   \* the version on the screen
    phase,   \* what the browser waits for: idle, the old picture, the new one, or the animation
    from,    \* the version that the view transition began with
    target,  \* the version that it leads to
    named,   \* the boundaries whose nodes have a name for the browser
    heard    \* what each boundary has been told

vars == <<trees, last, shown, phase, from, target, named, heard>>

What(old, new) ==
    IF old = new THEN "none"
    ELSE IF old.at = 0 THEN "enter"
    ELSE IF new.at = 0 THEN "exit"
    ELSE IF old.at # new.at THEN "share"
    ELSE "update"

Changes(v, w) == [b \in Boundaries |-> What(trees[v][b], trees[w][b])]
Present(v) == {b \in Boundaries : trees[v][b] # Gone}
Changed(v, w) == {b \in Present(w) : trees[v][b] # trees[w][b]}
Silence == [b \in Boundaries |-> "none"]

Init ==
    /\ trees = [v \in Versions |-> Blank]
    /\ last = 1
    /\ shown = 1
    /\ phase = "idle"
    /\ from = 1
    /\ target = 1
    /\ named = {}
    /\ heard = Silence

Add(tree) ==
    /\ last < Limit
    /\ last' = last + 1
    /\ trees' = [trees EXCEPT ![last + 1] = tree]

Update ==
    /\ \E tree \in Tree : Add(tree)
    /\ UNCHANGED <<shown, phase, from, target, named, heard>>

(* The names are there before the browser takes the old picture. *)
Start(v) ==
    /\ phase = "idle"
    /\ v \in shown..last
    /\ phase' = "old"
    /\ from' = shown
    /\ target' = v
    /\ named' = Present(shown)
    /\ heard' = Silence
    /\ UNCHANGED <<trees, last, shown>>

(* A page without a boundary, before and after, has nothing to animate. *)
ShowAtOnce(v) ==
    /\ phase = "idle"
    /\ v \in shown..last
    /\ Present(shown) = {}
    /\ Present(v) = {}
    /\ shown' = v
    /\ UNCHANGED <<trees, last, phase, from, target, named, heard>>

Change ==
    /\ phase = "old"
    /\ phase' = "new"
    /\ shown' = target
    /\ named' = Changed(from, target)
    /\ UNCHANGED <<trees, last, from, target, heard>>

Tell ==
    /\ phase = "new"
    /\ phase' = "playing"
    /\ heard' = Changes(from, target)
    /\ UNCHANGED <<trees, last, shown, from, target, named>>

(* Both pictures are taken, so the names may go before the animation ends. *)
Forget ==
    /\ phase = "playing"
    /\ named' = {}
    /\ UNCHANGED <<trees, last, shown, phase, from, target, heard>>

Finish ==
    /\ phase = "playing"
    /\ phase' = "idle"
    /\ named' = {}
    /\ UNCHANGED <<trees, last, shown, from, target, heard>>

(* What is left of the commit runs at once, without the browser, and then the urgent update. *)
Interrupt ==
    /\ phase # "idle"
    /\ \E tree \in Tree : Add(tree)
    /\ shown' = last'
    /\ phase' = IF phase = "playing" THEN "playing" ELSE "idle"
    /\ heard' = Changes(from, target)
    /\ named' = {}
    /\ UNCHANGED <<from, target>>

Next ==
    \/ Update
    \/ \E v \in Versions : Start(v) \/ ShowAtOnce(v)
    \/ Change
    \/ Tell
    \/ Forget
    \/ Finish
    \/ Interrupt

Spec == Init /\ [][Next]_vars
FairSpec ==
    /\ Spec
    /\ SF_vars(\E v \in Versions : v > shown /\ (Start(v) \/ ShowAtOnce(v)))
    /\ WF_vars(Change)
    /\ WF_vars(Tell)
    /\ WF_vars(Finish)
-----------------------------------------------------------------------------
TypeOK ==
    /\ trees \in [Versions -> Tree]
    /\ last \in Versions
    /\ shown \in 1..last
    /\ phase \in Phases
    /\ from \in 1..last
    /\ target \in from..last
    /\ named \in SUBSET Boundaries
    /\ heard \in [Boundaries -> Happenings]

(* Without a picture to take, no node has a name that another transition of the page would see. *)
NamesOnlyForPictures == phase = "idle" => named = {}

(* The old picture has the boundaries of the old tree, and the new one those that changed. *)
NamesOfThePicture ==
    /\ phase = "old" => shown = from /\ named = Present(from)
    /\ phase = "new" => shown = target /\ named = Changed(from, target)

(* A boundary hears nothing before the tree has changed, and then what happened, once for all. *)
HearsWhatHappened ==
    /\ phase \in {"old", "new"} => heard = Silence
    /\ phase = "playing" => heard = Changes(from, target)
    /\ heard \in {Silence, Changes(from, target)}

(* The tree of a version never changes, and the screen never goes back. *)
GoesForward == [][shown' >= shown /\ \A v \in 1..last : trees'[v] = trees[v]]_vars

(* The tree on the screen doesn't change while the browser takes a picture. *)
KeepsTheOldTree == [][phase = "idle" /\ phase' = "old" => shown' = shown]_vars

EndsUpToDate == <>[](shown = last)
=============================================================================
