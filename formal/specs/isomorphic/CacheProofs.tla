---------------------------- MODULE CacheProofs ----------------------------
EXTENDS Cache, TLAPS

Inv == TypeOK /\ RunsOnce /\ KeepsLast

LEMMA NoneIsNoResult == None \notin Result /\ None.kind # "suspends"
BY DEF None, Result, Kinds

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, RunsOnce, KeepsLast
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW key \in Keys, Hit(key) PROVE Inv'
    BY <2>1 DEF Hit, Inv, TypeOK, RunsOnce, KeepsLast
  <2>2. ASSUME NEW key \in Keys, NEW kind \in Kinds, Miss(key, kind) PROVE Inv'
    <3> DEFINE new == [kind |-> kind, run |-> runs[key] + 1]
    <3>1. new \in Result /\ new.run = runs[key] + 1 /\ runs[key] + 1 \in Nat
      BY DEF Inv, TypeOK, Result
    <3>2. entry' = [entry EXCEPT ![key] = new]
      BY <2>2 DEF Miss
    <3> HIDE DEF new
    <3>3. new # None
      BY <3>1, NoneIsNoResult
    <3>4. TypeOK'
      BY <2>2, <3>1, <3>2 DEF Miss, Inv, TypeOK
    <3>5. RunsOnce'
      BY <2>2, <3>2, <3>3 DEF Miss, Inv, TypeOK, RunsOnce
    <3>6. KeepsLast'
      BY <2>2, <3>1, <3>2 DEF Miss, Inv, TypeOK, KeepsLast
    <3> QED BY <3>4, <3>5, <3>6 DEF Inv
  <2>3. ASSUME NEW key \in Keys, Settle(key) PROVE Inv'
    <3>1. entry[key] # None
      BY <2>3, NoneIsNoResult DEF Settle
    <3> QED BY <2>3, <3>1 DEF Settle, Inv, TypeOK, RunsOnce, KeepsLast
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars, Inv, TypeOK, RunsOnce, KeepsLast
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
