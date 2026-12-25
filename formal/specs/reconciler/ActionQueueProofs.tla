------------------------- MODULE ActionQueueProofs -------------------------
EXTENDS ActionQueue, TLAPS

ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ InOrder /\ NoneLost /\ StopsAtError

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, InOrder, NoneLost, StopsAtError
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE LimitType DEF Inv, TypeOK, InOrder, NoneLost, StopsAtError
  <2>1. CASE Dispatch
    BY <2>1 DEF Dispatch
  <2>2. CASE DispatchAfterError
    BY <2>2 DEF DispatchAfterError
  <2>3. CASE Return
    <3>1. CASE waiting = <<>>
      BY <2>3, <3>1 DEF Return
    <3>2. CASE waiting # <<>>
      <4>1. /\ Len(waiting) \in Nat /\ Len(waiting) > 0
            /\ Head(waiting) = waiting[1] /\ Len(Tail(waiting)) = Len(waiting) - 1
            /\ \A n \in DOMAIN Tail(waiting) : Tail(waiting)[n] = waiting[n + 1] /\ n + 1 \in DOMAIN waiting
        BY <3>2
      <4>2. ~failed /\ 1 \in DOMAIN waiting
        BY <2>3, <4>1 DEF Return
      <4> QED BY <2>3, <3>2, <4>1, <4>2 DEF Return
    <3> QED BY <3>1, <3>2
  <2>4. CASE Throw
    BY <2>4 DEF Throw
  <2>5. CASE UNCHANGED vars
    BY <2>5 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
