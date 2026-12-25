------------------------- MODULE GestureQueueProofs -------------------------
EXTENDS GestureQueue, TLAPS

Inv == TypeOK /\ NoneTwice /\ RunsTheFirst

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, NoneTwice, RunsTheFirst
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE NoneType DEF Inv, TypeOK, NoneTwice, RunsTheFirst
  <2>1. ASSUME NEW timeline \in Timeline, Start(timeline) PROVE Inv'
    BY <2>1 DEF Start, Active
  <2>2. CASE Show
    BY <2>2 DEF Show
  <2>3. ASSUME NEW n \in DOMAIN queue, End(n) PROVE Inv'
    <3>1. /\ Len(queue) \in Nat /\ Len(queue) >= 1 /\ n \in 1..Len(queue)
          /\ queue' \in Seq(Timeline) /\ DOMAIN queue' = 1..(Len(queue) - 1)
          /\ Len(queue') = Len(queue) - 1
          /\ \A m \in DOMAIN queue' :
                queue'[m] = IF m < n THEN queue[m] ELSE queue[m + 1]
      BY <2>3 DEF End
    <3>2. TypeOK'
      BY <2>3, <3>1 DEF End
    <3>3. NoneTwice'
      BY <3>1
    <3>4. RunsTheFirst'
      <4> SUFFICES ASSUME running' # None PROVE queue' # <<>> /\ running' = queue'[1]
        OBVIOUS
      <4>1. running' = running /\ running # queue[n] /\ running = queue[1]
        BY <2>3 DEF End
      <4>2. n # 1 /\ Len(queue) - 1 >= 1 /\ 1 \in DOMAIN queue' /\ 1 < n
        BY <3>1, <4>1
      <4> QED BY <3>1, <4>1, <4>2
    <3> QED BY <3>2, <3>3, <3>4
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
