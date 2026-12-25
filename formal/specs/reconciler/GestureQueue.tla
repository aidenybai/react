---------------------------- MODULE GestureQueue ----------------------------
(***************************************************************************)
(* The gestures of a root, each with its timeline.  React shows one at a   *)
(* time, the first that started.  When a gesture ends, its view transition *)
(* stops, and the next one shows.                                          *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANT Timeline
None == "none"
ASSUME NoneType == None \notin Timeline

VARIABLES
    queue,   \* the gestures that go on, in the order of their start
    running  \* the one whose view transition runs, or None

vars == <<queue, running>>

Init ==
    /\ queue = <<>>
    /\ running = None

Active == {queue[n] : n \in DOMAIN queue}

Start(timeline) ==
    /\ timeline \notin Active
    /\ queue' = Append(queue, timeline)
    /\ UNCHANGED running

Show ==
    /\ running = None
    /\ queue # <<>>
    /\ running' = queue[1]
    /\ UNCHANGED queue

(* The gesture at `n` ends, and the later ones move up. *)
End(n) ==
    /\ n \in DOMAIN queue
    /\ queue' = [m \in 1..(Len(queue) - 1) |-> IF m < n THEN queue[m] ELSE queue[m + 1]]
    /\ running' = IF running = queue[n] THEN None ELSE running

Next ==
    \/ \E timeline \in Timeline : Start(timeline)
    \/ Show
    \/ \E n \in DOMAIN queue : End(n)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ queue \in Seq(Timeline)
    /\ running \in Timeline \cup {None}

NoneTwice == \A m, n \in DOMAIN queue : queue[m] = queue[n] => m = n

(* A view transition runs only for the first gesture, and stops when that ends. *)
RunsTheFirst == running # None => queue # <<>> /\ running = queue[1]
=============================================================================
