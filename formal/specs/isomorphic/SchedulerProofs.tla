-------------------------- MODULE SchedulerProofs --------------------------
EXTENDS Scheduler, NaturalsInduction, TLAPS

Base(x) == x \in State /\ Sorted(x) /\ OnTime(x) /\ ReadyIsDue(x)
Working(x) == Base(x) /\ x.loop

LEMMA Appended ==
    ASSUME NEW S, NEW q \in Seq(S), NEW e \in S
    PROVE  /\ Append(q, e) \in Seq(S)
           /\ Len(Append(q, e)) = Len(q) + 1
           /\ Append(q, e)[Len(q) + 1] = e
           /\ \A n \in 1..Len(q) : Append(q, e)[n] = q[n]
           /\ Len(q) \in Nat
OBVIOUS

LEMMA AddBase ==
    ASSUME NEW x, Base(x), NEW delay \in Nat, NEW timeout \in Int, NEW kind \in AllKinds
    PROVE  LET y == Add(x, delay, timeout, kind)
           IN  /\ Base(y)
               /\ y.loop = x.loop /\ y.alarms = x.alarms /\ y.now = x.now
               /\ \A a \in y.delayed : \/ a \in x.delayed /\ y.tasks[a] = x.tasks[a]
                                       \/ y.tasks[a].start = x.now + delay
               /\ delay = 0 => y.delayed = x.delayed
               /\ delay # 0 => y.ready = x.ready
<1> DEFINE task == [start |-> x.now + delay, expiry |-> x.now + delay + timeout, kind |-> kind]
           id == Len(x.tasks) + 1
           y == Add(x, delay, timeout, kind)
<1>1. x.tasks \in Seq(Task) /\ x.now \in Nat /\ task \in Task /\ x.ran \in Seq(Run)
  <2>1. x.tasks \in Seq(Task) /\ x.now \in Nat /\ x.ran \in Seq(Run)
    BY DEF Base, State
  <2>2. task \in Task
    BY <2>1 DEF Task
  <2> QED BY <2>1, <2>2
<1> HIDE DEF task
<1>2. /\ Append(x.tasks, task) \in Seq(Task)
      /\ Len(Append(x.tasks, task)) = id
      /\ Append(x.tasks, task)[id] = task
      /\ \A n \in 1..Len(x.tasks) : Append(x.tasks, task)[n] = x.tasks[n]
      /\ Len(x.tasks) \in Nat
  BY <1>1, Appended
<1>3. /\ y.tasks = Append(x.tasks, task) /\ y.now = x.now /\ y.ran = x.ran
      /\ y.loop = x.loop /\ y.alarms = x.alarms
      /\ y.ready = (IF delay = 0 THEN x.ready \cup {id} ELSE x.ready)
      /\ y.delayed = (IF delay = 0 THEN x.delayed ELSE x.delayed \cup {id})
  BY DEF Base, State, Add, task
<1>4. y \in State
  BY <1>2, <1>3 DEF Base, State, Add, task
<1>5. Sorted(y)
  BY <1>2, <1>3 DEF Base, Sorted, Ids
<1>6. OnTime(y)
  BY <1>1, <1>2, <1>3 DEF Base, OnTime, Ids
<1>7. task.start = x.now + delay
  BY DEF task
<1>8. ReadyIsDue(y)
  BY <1>1, <1>2, <1>3, <1>7 DEF Base, ReadyIsDue, Sorted, Ids
<1>9. \A a \in y.delayed : \/ a \in x.delayed /\ y.tasks[a] = x.tasks[a]
                           \/ y.tasks[a].start = x.now + delay
  BY <1>2, <1>3, <1>7 DEF Base, Sorted, Ids
<1> QED BY <1>3, <1>4, <1>5, <1>6, <1>8, <1>9 DEF Base

(* Constants of the callbacks, as AddBase needs them. *)
LEMMA Constants ==
    /\ Immediate \in Int /\ "plain" \in AllKinds /\ 0 \in Nat
    /\ Deferral \in Nat /\ Deferral # 0
    /\ Timeouts \cup {Immediate} \subseteq Int /\ Kinds \subseteq AllKinds /\ Delays \subseteq Nat
BY Types DEF Immediate, AllKinds, Deferral

LEMMA AddWorks ==
    ASSUME NEW x, Working(x), NEW delay \in Nat, NEW timeout \in Int, NEW kind \in AllKinds
    PROVE  Working(Add(x, delay, timeout, kind))
<1>1. Base(x) /\ x.loop
  BY DEF Working
<1>2. /\ Base(Add(x, delay, timeout, kind))
      /\ Add(x, delay, timeout, kind).loop = x.loop
  BY <1>1, AddBase
<1> QED BY <1>1, <1>2 DEF Working

LEMMA PromoteBase ==
    ASSUME NEW x, Base(x)
    PROVE  LET y == Promote(x)
           IN  /\ Base(y) /\ y.loop = x.loop /\ y.alarms = x.alarms /\ y.now = x.now
               /\ y.tasks = x.tasks /\ y.delayed \subseteq x.delayed
BY DEF Base, State, Promote, Due, Sorted, Ids, OnTime, ReadyIsDue

LEMMA DropBase ==
    ASSUME NEW x, Base(x), NEW a
    PROVE  LET y == Drop(x, a)
           IN  /\ Base(y) /\ y.loop = x.loop /\ y.alarms = x.alarms /\ y.now = x.now
               /\ y.tasks = x.tasks /\ y.delayed \subseteq x.delayed /\ y.ready \subseteq x.ready
BY DEF Base, State, Drop, Sorted, Ids, OnTime, ReadyIsDue

LEMMA LaterBase ==
    ASSUME NEW x, Base(x), NEW now \in Nat, x.now <= now
    PROVE  LET y == [x EXCEPT !.now = now]
           IN  /\ Base(y) /\ y.loop = x.loop /\ y.alarms = x.alarms /\ y.now = now
               /\ y.tasks = x.tasks /\ y.delayed = x.delayed /\ y.ready = x.ready
<1> DEFINE y == [x EXCEPT !.now = now]
<1>1. /\ y \in State /\ y.loop = x.loop /\ y.alarms = x.alarms /\ y.now = now
      /\ y.tasks = x.tasks /\ y.delayed = x.delayed /\ y.ready = x.ready /\ y.ran = x.ran
  BY DEF Base, State
<1>2. /\ x.now \in Nat /\ x.tasks \in Seq(Task) /\ x.ran \in Seq(Run)
      /\ \A n \in 1..Len(x.ran) : x.ran[n].at \in Nat
      /\ \A n \in 1..Len(x.tasks) : x.tasks[n].start \in Nat
  <2>1. x.now \in Nat /\ x.tasks \in Seq(Task) /\ x.ran \in Seq(Run)
    BY DEF Base, State
  <2>2. \A n \in 1..Len(x.ran) : x.ran[n] \in Run
    BY <2>1
  <2>3. \A n \in 1..Len(x.tasks) : x.tasks[n] \in Task
    BY <2>1
  <2> QED BY <2>1, <2>2, <2>3 DEF Task, Run
<1>3. OnTime(y)
  BY <1>1, <1>2 DEF Base, OnTime, Ids
<1>4. ReadyIsDue(y)
  BY <1>1, <1>2 DEF Base, ReadyIsDue, Sorted, Ids
<1> QED BY <1>1, <1>3, <1>4 DEF Base, Sorted, Ids

LEMMA CallBase ==
    ASSUME NEW x, Working(x), NEW a \in x.ready
    PROVE  /\ Working(Call(x, a))
           /\ x.tasks[a].kind \in {"yields", "throws"} =>
                 LET y == Call(x, a)
                 IN  /\ y.tasks = x.tasks /\ y.now = x.now /\ y.ready = x.ready \ {a}
                     /\ y.delayed = x.delayed
<1> DEFINE run == [id |-> a, late |-> Expired(x, a), at |-> x.now]
           called == [x EXCEPT !.ran = Append(x.ran, run), !.ready = x.ready \ {a}]
           others == called.ready \cup called.delayed
           kind == x.tasks[a].kind
<1>1. /\ x \in State /\ a \in 1..Len(x.tasks) /\ x.now \in Nat /\ x.tasks \in Seq(Task)
      /\ x.ran \in Seq(Run) /\ x.tasks[a] \in Task /\ a \in Nat /\ x.tasks[a].start <= x.now
  BY DEF Working, Base, State, Sorted, Ids, ReadyIsDue
<1>2. run \in Run /\ run.id = a /\ run.at = x.now /\ run.late = (x.tasks[a].expiry <= x.now)
  BY <1>1 DEF Run, Expired
<1> HIDE DEF run
<1>3. /\ Append(x.ran, run) \in Seq(Run) /\ Len(Append(x.ran, run)) = Len(x.ran) + 1
      /\ Append(x.ran, run)[Len(x.ran) + 1] = run
      /\ \A n \in 1..Len(x.ran) : Append(x.ran, run)[n] = x.ran[n]
      /\ Len(x.ran) \in Nat
  BY <1>1, <1>2
<1>4. /\ called \in State /\ called.loop = x.loop /\ called.now = x.now
      /\ called.tasks = x.tasks /\ called.ready = x.ready \ {a} /\ called.delayed = x.delayed
      /\ called.ran = Append(x.ran, run)
  BY <1>1, <1>3 DEF State
<1>5. OnTime(called)
  <2> SUFFICES ASSUME NEW n \in 1..(Len(x.ran) + 1)
               PROVE  LET r == Append(x.ran, run)[n]
                      IN  /\ r.id \in 1..Len(x.tasks)
                          /\ x.tasks[r.id].start <= r.at
                          /\ r.late <=> x.tasks[r.id].expiry <= r.at
                          /\ r.at <= x.now
    BY <1>3, <1>4 DEF OnTime, Ids
  <2>1. CASE n = Len(x.ran) + 1
    BY <2>1, <1>1, <1>2, <1>3
  <2>2. CASE n # Len(x.ran) + 1
    BY <2>2, <1>1, <1>3 DEF Working, Base, OnTime, Ids
  <2> QED BY <2>1, <2>2
<1>6. Base(called)
  BY <1>4, <1>5 DEF Working, Base, Sorted, Ids, ReadyIsDue
<1>7. Working(called)
  BY <1>4, <1>6 DEF Working
<1> HIDE DEF called
<1>8. Call(x, a) = CASE kind = "plain" -> called
          [] kind = "spawns" -> Add(called, 0, Immediate, "plain")
          [] kind = "defers" -> Add(called, Deferral, Immediate, "plain")
          [] kind = "slow" -> [called EXCEPT !.now = x.now + Slowness]
          [] kind = "cancels" ->
                IF others = {} THEN called
                ELSE Drop(called, CHOOSE b \in others : \A c \in others : c <= b)
          [] OTHER -> called
  BY DEF Call, called, run
<1>9. CASE kind = "spawns"
  <2>1. Call(x, a) = Add(called, 0, Immediate, "plain")
    BY <1>8, <1>9
  <2>2. Working(Add(called, 0, Immediate, "plain"))
    BY <1>7, Constants, AddWorks
  <2> QED BY <2>1, <2>2, <1>9
<1>10. CASE kind = "defers"
  <2>1. Call(x, a) = Add(called, Deferral, Immediate, "plain")
    BY <1>8, <1>10
  <2>2. Working(Add(called, Deferral, Immediate, "plain"))
    BY <1>7, Constants, AddWorks
  <2> QED BY <2>1, <2>2, <1>10
<1>11. CASE kind = "slow"
  <2>1. Call(x, a) = [called EXCEPT !.now = x.now + Slowness]
    BY <1>8, <1>11
  <2>2. x.now + Slowness \in Nat /\ called.now <= x.now + Slowness
    BY <1>1, <1>4 DEF Slowness
  <2> QED BY <2>1, <2>2, <1>7, <1>11, LaterBase DEF Working
<1>12. CASE kind = "cancels"
  <2>1. \/ Call(x, a) = called
        \/ \E b : Call(x, a) = Drop(called, b)
    BY <1>8, <1>12
  <2> QED BY <2>1, <1>7, <1>12, DropBase DEF Working
<1>13. CASE kind \notin {"spawns", "defers", "slow", "cancels"}
  BY <1>4, <1>7, <1>8, <1>13
<1> QED BY <1>9, <1>10, <1>11, <1>12, <1>13

LEMMA FirstReady == ASSUME NEW x, NEW a \in First(x) PROVE a \in x.ready
BY DEF First

LEMMA AfterRecursion ==
    ASSUME NEW x
    PROVE  /\ After(x)[0] = {x}
           /\ \A k \in Nat : After(x)[k + 1] =
                Goes(After(x)[k])
<1> DEFINE Def(v, k) == Goes(v)
           states[k \in Nat] == IF k = 0 THEN {x} ELSE Goes(states[k - 1])
<1>1. After(x) = states
  BY DEF After
<1>2. NatInductiveDefConclusion(states, {x}, Def)
  <2>1. NatInductiveDefHypothesis(states, {x}, Def)
    BY DEF NatInductiveDefHypothesis
  <2> QED BY <2>1, NatInductiveDef, Isa
<1>3. states[0] = {x} /\ \A k \in Nat : states[k + 1] = Goes(states[k])
  <2> SUFFICES ASSUME NEW k \in Nat PROVE states[0] = {x} /\ states[k + 1] = Goes(states[k])
    OBVIOUS
  <2>1. k + 1 \in Nat /\ k + 1 # 0 /\ (k + 1) - 1 = k
    OBVIOUS
  <2> QED BY <1>2, <2>1 DEF NatInductiveDefConclusion
<1> QED BY <1>1, <1>3

LEMMA AfterWorks ==
    ASSUME NEW x, Working(x)
    PROVE  \A k \in Nat : \A y \in After(x)[k] : Working(y)
<1> DEFINE P(k) == \A y \in After(x)[k] : Working(y)
<1>1. P(0)
  BY AfterRecursion
<1>2. ASSUME NEW k \in Nat, P(k) PROVE P(k + 1)
  <2> SUFFICES ASSUME NEW z \in After(x)[k + 1] PROVE Working(z)
    OBVIOUS
  <2>1. PICK y \in After(x)[k] : \E a \in First(y) : z = Promote(Call(y, a))
    BY AfterRecursion DEF Goes
  <2>2. PICK a \in First(y) : z = Promote(Call(y, a))
    BY <2>1
  <2>3. Working(Call(y, a))
    BY <1>2, <2>2, FirstReady, CallBase
  <2> QED BY <2>2, <2>3, PromoteBase DEF Working
<1> HIDE DEF P
<1>3. \A k \in Nat : P(k)
  BY <1>1, <1>2, NatInduction, Isa
<1> QED BY <1>3 DEF P

LEMMA SleepInv ==
    ASSUME NEW x, Base(x), x.ready = {}
    PROVE  Inv(Sleep(x))
<1> DEFINE y == Sleep(x)
<1>1. x \in State /\ x.delayed \subseteq 1..Len(x.tasks) /\ x.tasks \in Seq(Task)
  BY DEF Base, State, Sorted, Ids
<1>2. \A a \in x.delayed : x.tasks[a].start \in Nat
  BY <1>1 DEF Task
<1>3. Earliest(x) \subseteq Nat
  BY <1>2 DEF Earliest
<1>4. /\ y \in State /\ y.now = x.now /\ y.tasks = x.tasks /\ y.ran = x.ran /\ y.ready = x.ready
      /\ y.delayed = x.delayed /\ y.alarms = x.alarms \cup Earliest(x)
  BY <1>1, <1>3 DEF Sleep, State
<1>5. ASSUME NEW a \in x.delayed
      PROVE  \E alarm \in Earliest(x) : alarm <= x.tasks[a].start
  <2> DEFINE P(n) == \E b \in x.delayed : x.tasks[b].start = n
  <2>1. P(x.tasks[a].start) /\ x.tasks[a].start \in Nat
    BY <1>2, <1>5
  <2> HIDE DEF P
  <2>2. PICK m \in Nat : P(m) /\ \A k \in 0..(m - 1) : ~P(k)
    BY <2>1, SmallestNatural, Isa
  <2>3. PICK b \in x.delayed : x.tasks[b].start = m
    BY <2>2 DEF P
  <2>4. \A c \in x.delayed : m <= x.tasks[c].start
    <3> SUFFICES ASSUME NEW c \in x.delayed, ~(m <= x.tasks[c].start) PROVE FALSE
      OBVIOUS
    <3>1. x.tasks[c].start \in 0..(m - 1)
      BY <1>2, <2>2
    <3> QED BY <3>1, <2>2 DEF P
  <2>5. m \in Earliest(x)
    BY <2>3, <2>4 DEF Earliest
  <2> QED BY <2>4, <2>5, <1>5
<1>6. Wakes(y)
  BY <1>4, <1>5 DEF Wakes
<1> QED BY <1>4, <1>6 DEF Inv, Base, Sorted, OnTime, ReadyIsDue, Ids

LEMMA WorkingInv == ASSUME NEW x, Working(x) PROVE Inv(x)
BY DEF Working, Base, Inv, Wakes

LEMMA EndsInv ==
    ASSUME NEW x, Working(x), NEW z \in Ends(x)
    PROVE  Inv(z)
<1>1. CASE x.ready = {}
  BY <1>1, SleepInv, WorkingInv DEF Ends, Working
<1>2. CASE x.ready # {}
  <2>1. PICK a \in First(x) :
          \/ z = x
          \/ z = Call(x, a)
          \/ /\ x.tasks[a].kind = "yields"
             /\ z = Promote([Call(x, a) EXCEPT !.ready = x.ready, !.tasks[a].kind = "plain"])
    BY <1>2 DEF Ends
  <2>2. a \in x.ready
    BY <2>1, FirstReady
  <2>3. CASE z = x
    BY <2>3, WorkingInv
  <2>4. CASE z = Call(x, a)
    BY <2>2, <2>4, CallBase, WorkingInv
  <2>5. ASSUME x.tasks[a].kind = "yields",
               z = Promote([Call(x, a) EXCEPT !.ready = x.ready, !.tasks[a].kind = "plain"])
        PROVE  Inv(z)
    <3> DEFINE y == Call(x, a)
               w == [y EXCEPT !.ready = x.ready, !.tasks[a].kind = "plain"]
    <3>1. /\ Working(y) /\ y.tasks = x.tasks /\ y.now = x.now /\ y.ready = x.ready \ {a}
          /\ y.delayed = x.delayed
      BY <2>2, <2>5, CallBase
    <3> HIDE DEF y
    <3>2. /\ y \in State /\ a \in 1..Len(y.tasks) /\ y.tasks \in Seq(Task) /\ y.tasks[a] \in Task
          /\ x.ready \in SUBSET Nat
      BY <2>2, <3>1 DEF Working, Base, State, Sorted, Ids
    <3> DEFINE tasks == [y.tasks EXCEPT ![a].kind = "plain"]
    <3>3. /\ tasks \in Seq(Task) /\ Len(tasks) = Len(y.tasks)
          /\ \A n \in 1..Len(y.tasks) : /\ tasks[n].start = y.tasks[n].start
                                        /\ tasks[n].expiry = y.tasks[n].expiry
      BY <3>2 DEF Task, AllKinds
    <3> HIDE DEF tasks
    <3>4. /\ w \in State /\ w.tasks = tasks /\ w.ready = x.ready /\ w.delayed = y.delayed
          /\ w.now = y.now /\ w.ran = y.ran /\ w.loop = y.loop
      BY <3>2, <3>3 DEF State, tasks
    <3>5. Sorted(w)
      BY <3>1, <3>3, <3>4 DEF Working, Base, Sorted, Ids
    <3>6. OnTime(w)
      BY <3>1, <3>3, <3>4 DEF Working, Base, OnTime, Ids
    <3>7. ReadyIsDue(w)
      BY <3>1, <3>3, <3>4, <3>5 DEF Working, Base, ReadyIsDue, Sorted, Ids
    <3>8. Working(w)
      BY <3>1, <3>4, <3>5, <3>6, <3>7 DEF Working, Base
    <3>9. Working(Promote(w))
      BY <3>8, PromoteBase DEF Working
    <3> QED BY <2>5, <3>9, WorkingInv DEF y
  <2> QED BY <2>1, <2>3, <2>4, <2>5
<1> QED BY <1>1, <1>2

THEOREM InitInv == Init => Inv(s)
<1> SUFFICES ASSUME Init PROVE Inv(s)
  OBVIOUS
<1>1. s \in State /\ s.tasks = <<>> /\ s.ran = <<>> /\ s.ready = {} /\ s.delayed = {} /\ s.now = 0
  BY DEF Init, State
<1> QED BY <1>1 DEF Inv, Sorted, OnTime, ReadyIsDue, Wakes, Ids

LEMMA InvBase == ASSUME NEW x, Inv(x) PROVE Base(x)
BY DEF Inv, Base

LEMMA NowInv ==
    ASSUME Inv(s), NEW timeout \in Timeouts \cup {Immediate}, NEW kind \in Kinds,
           ScheduleNow(timeout, kind)
    PROVE  Inv(s')
<1> DEFINE y == Add(s, 0, timeout, kind)
<1>0. Base(s) /\ timeout \in Int /\ kind \in AllKinds /\ 0 \in Nat
  BY InvBase, Constants
<1>1. Base(y)
  BY <1>0, AddBase
<1>2. s' = [y EXCEPT !.loop = TRUE]
  BY DEF ScheduleNow
<1> HIDE DEF y
<1>3. Working([y EXCEPT !.loop = TRUE])
  BY <1>1 DEF Working, Base, State, Sorted, OnTime, ReadyIsDue, Ids
<1> QED BY <1>2, <1>3, WorkingInv

LEMMA LaterInv ==
    ASSUME Inv(s), NEW delay \in Delays, NEW timeout \in Timeouts \cup {Immediate},
           NEW kind \in Kinds, ScheduleLater(delay, timeout, kind)
    PROVE  Inv(s')
<1> DEFINE y == Add(s, delay, timeout, kind)
           start == s.now + delay
<1>0. delay \in Nat /\ delay # 0 /\ s.now \in Nat /\ s.alarms \in SUBSET Nat
  BY Types DEF ScheduleLater, Inv, State
<1>a. Base(s) /\ timeout \in Int /\ kind \in AllKinds
  BY InvBase, Constants
<1>1. /\ Base(y) /\ y.loop = s.loop /\ y.alarms = s.alarms /\ y.ready = s.ready
      /\ \A a \in y.delayed : \/ a \in s.delayed /\ y.tasks[a] = s.tasks[a]
                              \/ y.tasks[a].start = start
  BY <1>0, <1>a, AddBase
<1>2. \A a \in s.delayed : s.tasks[a].start \in Nat
  BY DEF Inv, State, Sorted, Ids, Task
<1>3. \/ /\ s.loop \/ \E alarm \in s.alarms : alarm <= start
         /\ s' = y
      \/ \E gone \in SUBSET s.alarms :
         /\ \A alarm \in gone : alarm > start
         /\ s' = [y EXCEPT !.alarms = (s.alarms \ gone) \cup {start}]
  BY DEF ScheduleLater
<1> HIDE DEF y
<1>4. CASE /\ s.loop \/ \E alarm \in s.alarms : alarm <= start
           /\ s' = y
  BY <1>1, <1>4 DEF Inv, Base, Wakes
<1>5. ASSUME NEW gone \in SUBSET s.alarms, \A alarm \in gone : alarm > start,
             s' = [y EXCEPT !.alarms = (s.alarms \ gone) \cup {start}]
      PROVE  Inv(s')
  <2>1. /\ s' \in State /\ s'.now = y.now /\ s'.tasks = y.tasks /\ s'.ran = y.ran
        /\ s'.ready = y.ready /\ s'.delayed = y.delayed /\ s'.loop = y.loop
        /\ s'.alarms = (s.alarms \ gone) \cup {start}
    BY <1>0, <1>1, <1>5 DEF Base, State
  <2>2. Base(s')
    BY <1>1, <2>1 DEF Base, Sorted, OnTime, ReadyIsDue, Ids
  <2>3. Wakes(s')
    <3> SUFFICES ASSUME ~s.loop, NEW a \in y.delayed
                 PROVE  \E alarm \in s'.alarms : alarm <= y.tasks[a].start
      BY <1>1, <2>1 DEF Inv, Wakes
    <3>1. CASE y.tasks[a].start = start
      BY <3>1, <2>1, <1>0
    <3>2. CASE a \in s.delayed /\ y.tasks[a] = s.tasks[a]
      <4>1. PICK alarm \in s.alarms : alarm <= s.tasks[a].start
        BY <3>2 DEF Inv, Wakes
      <4>2. CASE alarm \in gone
        BY <4>1, <4>2, <3>2, <1>0, <1>2, <1>5, <2>1
      <4>3. CASE alarm \notin gone
        BY <4>1, <4>3, <3>2, <2>1
      <4> QED BY <4>2, <4>3
    <3> QED BY <3>1, <3>2, <1>1
  <2> QED BY <2>2, <2>3 DEF Inv, Base
<1> QED BY <1>3, <1>4, <1>5

LEMMA CancelInv == ASSUME Inv(s), NEW a, Cancel(a) PROVE Inv(s')
BY InvBase, DropBase DEF Cancel, Inv, Base, Wakes

LEMMA AdvanceInv == ASSUME Inv(s), NEW time \in Delays, Advance(time) PROVE Inv(s')
<1>1. s.now + time \in Nat /\ s.now <= s.now + time
  BY Types DEF Inv, State
<1> QED BY <1>1, InvBase, LaterBase DEF Advance, Inv, Base, Wakes

LEMMA MessageInv == ASSUME Inv(s), Message PROVE Inv(s')
<1>1. PICK x \in Begin, k \in 0..(2 * Limit) : \E y \in After(x)[k] : s' \in Ends(y)
  BY DEF Message
<1> PICK y \in After(x)[k] : s' \in Ends(y)
  BY <1>1
<1>2. PICK gone \in SUBSET s.alarms : x = Promote([s EXCEPT !.alarms = s.alarms \ gone])
  BY <1>1 DEF Begin
<1>3. Working([s EXCEPT !.alarms = s.alarms \ gone])
  BY DEF Message, Working, Base, Inv, State, Sorted, OnTime, ReadyIsDue, Ids
<1>4. Working(x)
  BY <1>2, <1>3, PromoteBase DEF Working
<1>5. k \in Nat
  BY <1>1, Types
<1>6. Working(y)
  BY <1>1, <1>4, <1>5, AfterWorks
<1> QED BY <1>1, <1>6, EndsInv

LEMMA AlarmInv == ASSUME Inv(s), NEW alarm \in s.alarms, Alarm(alarm) PROVE Inv(s')
<1> DEFINE now == IF alarm > s.now THEN alarm ELSE s.now
<1>1. PICK left \in {s.alarms, s.alarms \ {alarm}} :
        LET x == Promote([s EXCEPT !.now = now, !.alarms = left])
        IN  s' = IF s.loop \/ x.ready # {} THEN [x EXCEPT !.loop = TRUE] ELSE Sleep(x)
  BY DEF Alarm
<1>2. now \in Nat /\ s.now <= now /\ s.alarms \in SUBSET Nat /\ s \in State
  BY DEF Inv, State
<1> HIDE DEF now
<1> DEFINE late == [s EXCEPT !.now = now]
           w == [s EXCEPT !.now = now, !.alarms = left]
           x == Promote(w)
<1>3. Base(late) /\ late \in State
  BY <1>2, InvBase, LaterBase DEF Base
<1>4. /\ w \in State /\ w.now = late.now /\ w.tasks = late.tasks /\ w.ready = late.ready
      /\ w.delayed = late.delayed /\ w.ran = late.ran
  BY <1>2 DEF State
<1>5. Base(w)
  BY <1>3, <1>4 DEF Base, Sorted, OnTime, ReadyIsDue, Ids
<1>6. Base(x)
  BY <1>5, PromoteBase
<1>7. s' = IF s.loop \/ x.ready # {} THEN [x EXCEPT !.loop = TRUE] ELSE Sleep(x)
  BY <1>1
<1> HIDE DEF x
<1>8. Working([x EXCEPT !.loop = TRUE])
  BY <1>6 DEF Working, Base, State, Sorted, OnTime, ReadyIsDue, Ids
<1> QED BY <1>6, <1>7, <1>8, WorkingInv, SleepInv

THEOREM Safety == Spec => []Safe
<1>1. Init => Inv(s)
  BY InitInv
<1>2. Inv(s) /\ [Next]_s => Inv(s)'
  <2> SUFFICES ASSUME Inv(s), [Next]_s PROVE Inv(s)'
    OBVIOUS
  <2>1. CASE UNCHANGED s
    BY <2>1 DEF Inv, State, Sorted, OnTime, ReadyIsDue, Wakes, Ids
  <2>2. CASE Next
    <3>1. Inv(s')
      BY <2>2, NowInv, LaterInv, CancelInv, AdvanceInv, MessageInv, AlarmInv DEF Next
    <3> QED BY <3>1
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>2, PTL DEF Spec, Safe
=============================================================================
