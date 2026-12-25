------------------------------- MODULE Rebase -------------------------------
(***************************************************************************)
(* The state of a reducer whose updates render at different priorities.    *)
(* React may show some updates before others, but what it shows is always   *)
(* the replay, in the order of dispatch, of the updates that it includes.   *)
(* It never leaves out a sync update, and once no work is left it has all.  *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANT Limit  \* how many updates there are

VARIABLES
    updates,  \* every update so far, in the order of dispatch
    shown,    \* the state on the screen
    busy      \* whether React has work left

vars == <<updates, shown, busy>>

(* Two operations that don't commute, so the order of the replay shows. *)
Op == {"add", "double"}
Apply(state, op) == IF op = "add" THEN state + 1 ELSE state * 2
First == 1

(* "later" stands for default updates and transitions: React may show them after its event. *)
Lanes == {"sync", "later"}
Update == [op : Op, lane : Lanes]

(* The states on the way through `queue`, with the updates whose index is in `included`. *)
States(queue, included) ==
    LET state[n \in 0..Len(queue)] ==
            IF n = 0 THEN First
            ELSE IF n \in included THEN Apply(state[n - 1], queue[n].op)
            ELSE state[n - 1]
    IN  state

Replay(queue, included) == States(queue, included)[Len(queue)]

SyncOnes(queue) == {n \in DOMAIN queue : queue[n].lane = "sync"}

Init ==
    /\ updates = <<>>
    /\ shown = First
    /\ busy = FALSE

(* What a commit may show, and whether work is left after it. *)
Show(queue) ==
    \E included \in SUBSET (DOMAIN queue) :
        /\ SyncOnes(queue) \subseteq included
        /\ shown' = Replay(queue, included)
        /\ busy' \in BOOLEAN
        /\ ~busy' => included = DOMAIN queue

(* A sync update is on the screen when its event ends. *)
DispatchSync(op) ==
    /\ Len(updates) < Limit
    /\ updates' = Append(updates, [op |-> op, lane |-> "sync"])
    /\ Show(updates')

DispatchLater(op) ==
    /\ Len(updates) < Limit
    /\ updates' = Append(updates, [op |-> op, lane |-> "later"])
    /\ shown' = shown
    /\ busy' = TRUE

(* A task renders all or a part of the work, and commits or not. *)
Work ==
    /\ busy
    /\ updates' = updates
    /\ \/ Show(updates)
       \/ shown' = shown /\ busy' = busy

Next == (\E op \in Op : DispatchSync(op) \/ DispatchLater(op)) \/ Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ updates \in Seq(Update)
    /\ busy \in BOOLEAN

ShowsAReplay ==
    \E included \in SUBSET (DOMAIN updates) :
        /\ SyncOnes(updates) \subseteq included
        /\ shown = Replay(updates, included)

SettlesInOrder == ~busy => shown = Replay(updates, DOMAIN updates)
=============================================================================
