-------------------------- MODULE ExpirationProofs --------------------------
EXTENDS Expiration, TLAPS

ASSUME ConstantTypes ==
    /\ Fast \subseteq Lane /\ Slow \subseteq Lane
    /\ FastWait \in Nat /\ SlowWait \in Nat
    /\ Step \subseteq Nat

Inv == TypeOK /\ DeadlinesHold /\ OnlyTimedLanesExpire

LEMMA WaitType == \A lane \in Lane : Wait(lane) \in Nat
  BY ConstantTypes DEF Wait

LEMMA StepInv == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE ConstantTypes, WaitType DEF Inv, TypeOK, DeadlinesHold, OnlyTimedLanesExpire, Timed
<1>1. ASSUME NEW step \in Step, Tick(step) PROVE Inv'
  <2>1. step \in Nat /\ now' = now + step /\ now' \in Nat \ {0}
    BY <1>1 DEF Tick
  <2> QED BY <1>1, <2>1 DEF Tick
<1>2. ASSUME NEW lane \in Lane, Update(lane) PROVE Inv'
  BY <1>2 DEF Update
<1>3. ASSUME NEW lane \in Lane, Suspend(lane) PROVE Inv'
  BY <1>3 DEF Suspend
<1>4. ASSUME NEW lane \in Lane, Ping(lane) PROVE Inv'
  BY <1>4 DEF Ping
<1>5. ASSUME NEW lane \in Lane, Finish(lane) PROVE Inv'
  BY <1>5 DEF Finish
<1>6. CASE Mark
  BY <1>6 DEF Mark
<1>7. CASE UNCHANGED vars
  BY <1>7 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5, <1>6, <1>7 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, DeadlinesHold, OnlyTimedLanesExpire
<1> QED BY <1>1, StepInv, PTL DEF Spec

THEOREM InTime == Spec => ExpiresInTime
<1>1. Inv /\ [Next]_vars =>
        [\A lane \in Lane :
          /\ lane \in expired' \ expired => deadline[lane] # 0 /\ deadline[lane] <= now
          /\ deadline[lane] # 0 /\ deadline'[lane] # deadline[lane] => deadline'[lane] = 0]_vars
  <2> SUFFICES ASSUME Inv, Next PROVE
        \A lane \in Lane :
          /\ lane \in expired' \ expired => deadline[lane] # 0 /\ deadline[lane] <= now
          /\ deadline[lane] # 0 /\ deadline'[lane] # deadline[lane] => deadline'[lane] = 0
    BY DEF vars
  <2> QED BY DEF Inv, TypeOK, Next, Tick, Update, Suspend, Ping, Finish, Mark
<1> QED BY <1>1, Safety, PTL DEF Spec, ExpiresInTime
=============================================================================
