----------------------------- MODULE Expiration -----------------------------
(***************************************************************************)
(* Urgent work can come in all the time.  So that it can't hold back the   *)
(* rest for ever, a lane gets a deadline when React first sees it ready,   *)
(* and expires after it: from then on nothing interrupts it.  Data has no  *)
(* deadline: a lane that waits for it starts anew.                         *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Lane,
    Fast,      \* lanes of events of the user, with a short wait
    Slow,      \* lanes of other updates
    FastWait,
    SlowWait,
    Step,      \* by how much time may move at once
    MaxTime

VARIABLES
    now,
    pending,
    waiting,   \* pending lanes that wait for data
    deadline,  \* 0 when a lane has none
    expired

vars == <<now, pending, waiting, deadline, expired>>

Wait(lane) == IF lane \in Fast THEN FastWait ELSE SlowWait
Timed == Fast \cup Slow

Init ==
    /\ now = 1
    /\ pending = {}
    /\ waiting = {}
    /\ deadline = [lane \in Lane |-> 0]
    /\ expired = {}

Tick(step) == now' = now + step /\ UNCHANGED <<pending, waiting, deadline, expired>>

Update(lane) ==
    /\ pending' = pending \cup {lane}
    /\ waiting' = {}
    /\ UNCHANGED <<now, deadline, expired>>

(* React does this whenever it yields and whenever it schedules a root. *)
Mark ==
    /\ deadline' = [lane \in Lane |->
           IF lane \in (pending \cap Timed) \ waiting /\ deadline[lane] = 0
           THEN now + Wait(lane) ELSE deadline[lane]]
    /\ expired' = expired \cup {lane \in pending : deadline[lane] # 0 /\ deadline[lane] <= now}
    /\ UNCHANGED <<now, pending, waiting>>

Suspend(lane) ==
    /\ lane \in pending
    /\ waiting' = waiting \cup {lane}
    /\ deadline' = [deadline EXCEPT ![lane] = 0]
    /\ UNCHANGED <<now, pending, expired>>

Ping(lane) ==
    /\ waiting' = waiting \ {lane}
    /\ UNCHANGED <<now, pending, deadline, expired>>

Finish(lane) ==
    /\ lane \in pending
    /\ pending' = pending \ {lane}
    /\ waiting' = {}
    /\ deadline' = [deadline EXCEPT ![lane] = 0]
    /\ expired' = expired \ {lane}
    /\ UNCHANGED now

Next ==
    \/ \E step \in Step : Tick(step)
    \/ \E lane \in Lane : Update(lane) \/ Suspend(lane) \/ Ping(lane) \/ Finish(lane)
    \/ Mark

Spec == Init /\ [][Next]_vars

StateConstraint == now < MaxTime
-----------------------------------------------------------------------------
TypeOK ==
    /\ now \in Nat \ {0}
    /\ pending \in SUBSET Lane
    /\ waiting \in SUBSET pending
    /\ deadline \in [Lane -> Nat]
    /\ expired \in SUBSET pending

(* Only pending lanes that don't wait for data have a deadline, and never one that is too late. *)
DeadlinesHold ==
    \A lane \in Lane : deadline[lane] # 0 =>
        /\ lane \in (pending \cap Timed) \ waiting
        /\ deadline[lane] <= now + Wait(lane)

(* Retries have to be cut into slices, and idle work has no hurry. *)
OnlyTimedLanesExpire == expired \subseteq Timed

(* A lane that is ready expires at the first look after its deadline, and never before. *)
ExpiresInTime ==
    [][\A lane \in Lane :
          /\ lane \in expired' \ expired => deadline[lane] # 0 /\ deadline[lane] <= now
          /\ deadline[lane] # 0 /\ deadline'[lane] # deadline[lane] => deadline'[lane] = 0]_vars
=============================================================================
