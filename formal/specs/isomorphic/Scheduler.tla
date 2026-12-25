----------------------------- MODULE Scheduler -----------------------------
(***************************************************************************)
(* The contract of the scheduler, with every task that is not cancelled.   *)
(* A message is a task of the browser in which the scheduler works.  It     *)
(* runs one or more callbacks, in the order of their expiration, and may    *)
(* yield before one that hasn't expired.  An alarm is a timeout that wakes  *)
(* the scheduler for a delayed task.                                        *)
(***************************************************************************)
EXTENDS Integers, Sequences

CONSTANTS
    Limit,     \* how many tasks there are
    Delays,    \* the delays of tasks, and how far the clock moves at once
    Timeouts,  \* how long tasks may wait, but for those that are immediate
    Kinds      \* what callbacks do

ASSUME Types ==
    /\ Limit \in Nat
    /\ Delays \subseteq Nat
    /\ Timeouts \subseteq Nat
    /\ Kinds \subseteq {"plain", "yields", "throws", "spawns", "defers", "cancels", "slow"}

VARIABLE s

(*  plain   does nothing and ends
    yields  returns a continuation, which is plain
    throws  throws
    spawns  schedules a task that has expired already
    defers  schedules a task with a delay
    cancels cancels the newest other task
    slow    takes a long time                                              *)
AllKinds == {"plain", "yields", "throws", "spawns", "defers", "cancels", "slow"}
Immediate == -1
Deferral == 10
Slowness == 300

Task == [start : Nat, expiry : Int, kind : AllKinds]
Run == [id : Nat, late : BOOLEAN, at : Nat]

(* A state has all but the order of the tasks: Before gives that. *)
State ==
    [now     : Nat,
     tasks   : Seq(Task),     \* every task so far
     ready   : SUBSET Nat,    \* the tasks that may run
     delayed : SUBSET Nat,    \* the tasks whose delay isn't over
     ran     : Seq(Run),      \* every call of a callback, in order
     loop    : BOOLEAN,       \* a message is on its way, or running
     alarms  : SUBSET Nat]    \* when timeouts fire

Before(x, a, b) ==
    \/ x.tasks[a].expiry < x.tasks[b].expiry
    \/ x.tasks[a].expiry = x.tasks[b].expiry /\ a < b

First(x) == {a \in x.ready : \A b \in x.ready : a = b \/ Before(x, a, b)}
Expired(x, a) == x.tasks[a].expiry <= x.now
Due(x) == {a \in x.delayed : x.tasks[a].start <= x.now}

Promote(x) == [x EXCEPT !.ready = x.ready \cup Due(x), !.delayed = x.delayed \ Due(x)]

(* The start of the delayed task that comes first, if there is one. *)
Earliest(x) == {x.tasks[a].start : a \in {b \in x.delayed :
                    \A c \in x.delayed : x.tasks[b].start <= x.tasks[c].start}}

(* The scheduler has nothing to run, and sleeps until a delay is over. *)
Sleep(x) == [x EXCEPT !.loop = FALSE, !.alarms = x.alarms \cup Earliest(x)]

Add(x, delay, timeout, kind) ==
    LET task == [start |-> x.now + delay, expiry |-> x.now + delay + timeout, kind |-> kind]
        id == Len(x.tasks) + 1
    IN  [x EXCEPT !.tasks = Append(x.tasks, task),
                  !.ready = IF delay = 0 THEN x.ready \cup {id} ELSE x.ready,
                  !.delayed = IF delay = 0 THEN x.delayed ELSE x.delayed \cup {id}]

Drop(x, a) == [x EXCEPT !.ready = x.ready \ {a}, !.delayed = x.delayed \ {a}]
-----------------------------------------------------------------------------
Init == s = [now |-> 0, tasks |-> <<>>, ready |-> {}, delayed |-> {}, ran |-> <<>>,
             loop |-> FALSE, alarms |-> {}]

ScheduleNow(timeout, kind) ==
    /\ Len(s.tasks) < Limit
    /\ s' = [Add(s, 0, timeout, kind) EXCEPT !.loop = TRUE]

(* Without a message on its way, an alarm must wake the scheduler in time.  *)
(* A new one may replace one that comes later.                               *)
ScheduleLater(delay, timeout, kind) ==
    /\ Len(s.tasks) < Limit
    /\ delay > 0
    /\ LET x == Add(s, delay, timeout, kind)
           start == s.now + delay
       IN  \/ /\ s.loop \/ \E alarm \in s.alarms : alarm <= start
              /\ s' = x
           \/ \E gone \in SUBSET s.alarms :
              /\ \A alarm \in gone : alarm > start
              /\ s' = [x EXCEPT !.alarms = (s.alarms \ gone) \cup {start}]

Cancel(a) == s' = Drop(s, a)

Advance(time) == s' = [s EXCEPT !.now = s.now + time]

(* The callback of `a` runs to its end, and the scheduler may go on. *)
Call(x, a) ==
    LET kind == x.tasks[a].kind
        called == [x EXCEPT
                     !.ran = Append(x.ran, [id |-> a, late |-> Expired(x, a), at |-> x.now]),
                     !.ready = x.ready \ {a}]
        others == called.ready \cup called.delayed
    IN  CASE kind = "plain" -> called
          [] kind = "spawns" -> Add(called, 0, Immediate, "plain")
          [] kind = "defers" -> Add(called, Deferral, Immediate, "plain")
          [] kind = "slow" -> [called EXCEPT !.now = x.now + Slowness]
          [] kind = "cancels" ->
                IF others = {} THEN called
                ELSE Drop(called, CHOOSE b \in others : \A c \in others : c <= b)
          [] OTHER -> called

GoesOn(x, a) == x.tasks[a].kind \notin {"yields", "throws"}

Goes(states) ==
    UNION {{Promote(Call(y, a)) : a \in {b \in First(y) : GoesOn(y, b)}} : y \in states}

(* The states after k calls. *)
After(x) ==
    LET states[k \in Nat] == IF k = 0 THEN {x} ELSE Goes(states[k - 1])
    IN  states

(* How a message ends: nothing is left, or it yields before a task that      *)
(* hasn't expired, or a callback returned a continuation or threw.           *)
Ends(x) ==
    IF x.ready = {} THEN {x, Sleep(x)}
    ELSE UNION {
            (IF Expired(x, a) THEN {} ELSE {x})
            \cup (IF x.tasks[a].kind = "throws" THEN {Call(x, a)} ELSE {})
            \cup (IF x.tasks[a].kind = "yields"
                  THEN LET y == Call(x, a)
                       IN  {Promote([y EXCEPT !.ready = x.ready, !.tasks[a].kind = "plain"])}
                  ELSE {}) :
            a \in First(x)}

(* A message cancels at most one alarm. *)
Begin == {Promote([s EXCEPT !.alarms = s.alarms \ gone]) :
             gone \in {{}} \cup {{alarm} : alarm \in s.alarms}}

(* No message makes more calls than there may be tasks. *)
Message ==
    /\ s.loop
    /\ \E x \in Begin : \E k \in 0..(2 * Limit) : \E y \in After(x)[k] : s' \in Ends(y)

Alarm(alarm) ==
    /\ \A other \in s.alarms : alarm <= other
    /\ \E left \in {s.alarms, s.alarms \ {alarm}} :
        LET now == IF alarm > s.now THEN alarm ELSE s.now
            x == Promote([s EXCEPT !.now = now, !.alarms = left])
        IN  s' = IF s.loop \/ x.ready # {} THEN [x EXCEPT !.loop = TRUE] ELSE Sleep(x)

Next ==
    \/ \E timeout \in Timeouts \cup {Immediate}, kind \in Kinds :
        \/ ScheduleNow(timeout, kind)
        \/ \E delay \in Delays : ScheduleLater(delay, timeout, kind)
    \/ \E a \in s.ready \cup s.delayed : Cancel(a)
    \/ \E time \in Delays : Advance(time)
    \/ Message
    \/ \E alarm \in s.alarms : Alarm(alarm)

Spec == Init /\ [][Next]_s
-----------------------------------------------------------------------------
Ids(x) == 1..Len(x.tasks)

(* A task is ready or delayed, or done or cancelled. *)
Sorted(x) ==
    /\ x.ready \subseteq Ids(x)
    /\ x.delayed \subseteq Ids(x)
    /\ x.ready \cap x.delayed = {}

(* No callback runs before its delay is over, and each learns if it is late. *)
OnTime(x) ==
    \A n \in 1..Len(x.ran) :
        LET run == x.ran[n]
        IN  /\ run.id \in Ids(x)
            /\ x.tasks[run.id].start <= run.at
            /\ run.late <=> x.tasks[run.id].expiry <= run.at
            /\ run.at <= x.now

(* Work never waits without something on its way that wakes the scheduler. *)
Wakes(x) ==
    \/ x.loop
    \/ /\ x.ready = {}
       /\ \A a \in x.delayed : \E alarm \in x.alarms : alarm <= x.tasks[a].start

ReadyIsDue(x) == \A a \in x.ready : x.tasks[a].start <= x.now

Inv(x) == x \in State /\ Sorted(x) /\ OnTime(x) /\ ReadyIsDue(x) /\ Wakes(x)

Safe == Inv(s)

(* For a finite search. *)
Early ==
    /\ s.now <= 40
    /\ Len(s.ran) <= 3
    /\ Len(s.tasks) <= 3
FewTasks == Early /\ Len(s.tasks) <= 1
=============================================================================
