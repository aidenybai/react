---------------------------- MODULE CommitFilter ----------------------------
(***************************************************************************)
(* The commits of a profile that the Profiler shows, and the one that is    *)
(* selected. The filter hides the commits that are faster than a limit.     *)
(***************************************************************************)
EXTENDS Integers

CONSTANTS
    Size,    \* the number of commits
    Limits,  \* the limits that a user sets, and how long a commit can take
    NoCommit     \* no commit

VARIABLES
    durations,  \* how long each commit took
    isOn,       \* whether the filter hides anything
    limit,
    selected

vars == <<durations, isOn, limit, selected>>

Commits == 0..(Size - 1)

Shown(on, least) == {commit \in Commits : on => durations[commit] >= least}

First(set) == CHOOSE commit \in set : \A other \in set : commit <= other
Last(set) == CHOOSE commit \in set : \A other \in set : other <= commit
Before(set, commit) == {other \in set : other < commit}
After(set, commit) == {other \in set : other > commit}

(* The selection after the filter shows another set. *)
Adjust(set) ==
    IF set = {} THEN NoCommit
    ELSE IF selected = NoCommit THEN First(set)
    ELSE IF selected \in set THEN selected
    ELSE IF Before(set, selected) # {} THEN Last(Before(set, selected))
    ELSE First(set)

Init ==
    /\ durations \in [Commits -> Limits]
    /\ isOn = FALSE
    /\ limit \in Limits
    /\ selected = NoCommit

Switch(on) ==
    /\ isOn' = on
    /\ selected' = Adjust(Shown(on, limit))
    /\ UNCHANGED <<durations, limit>>

SetLimit(least) ==
    /\ limit' = least
    /\ selected' = Adjust(Shown(isOn, least))
    /\ UNCHANGED <<durations, isOn>>

Select(commit) ==
    /\ commit \in Shown(isOn, limit)
    /\ selected' = commit
    /\ UNCHANGED <<durations, isOn, limit>>

(* The arrows go around. *)
GoToNext ==
    /\ selected # NoCommit
    /\ LET set == Shown(isOn, limit) IN
       selected' = IF After(set, selected) = {} THEN First(set) ELSE First(After(set, selected))
    /\ UNCHANGED <<durations, isOn, limit>>

GoToPrevious ==
    /\ selected # NoCommit
    /\ LET set == Shown(isOn, limit) IN
       selected' = IF Before(set, selected) = {} THEN Last(set) ELSE Last(Before(set, selected))
    /\ UNCHANGED <<durations, isOn, limit>>

Next ==
    \/ \E on \in BOOLEAN : Switch(on)
    \/ \E least \in Limits : SetLimit(least)
    \/ \E commit \in Commits : Select(commit)
    \/ GoToNext
    \/ GoToPrevious

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
(* A selected commit is one that the filter shows. *)
SelectsShown == selected = NoCommit \/ selected \in Shown(isOn, limit)
=============================================================================
