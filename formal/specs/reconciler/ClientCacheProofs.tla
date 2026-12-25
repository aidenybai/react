------------------------- MODULE ClientCacheProofs -------------------------
EXTENDS ClientCache, TLAPS

ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ NeverTears /\ IsFresh

LEMMA Step == Inv /\ [Next]_vars => Inv' /\ (shown' >= shown /\ first' >= first)
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv' /\ (shown' >= shown /\ first' >= first)
  OBVIOUS
<1> USE LimitType DEF Inv, TypeOK, NeverTears, IsFresh
<1>1. CASE Change
  BY <1>1 DEF Change
<1>2. CASE Update
  BY <1>2 DEF Update, Work
<1>3. CASE UNCHANGED <<version, updates, fresh>> /\ Work
  BY <1>3 DEF Work
<1>4. CASE UNCHANGED vars
  BY <1>4 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Next

THEOREM Safety == Spec => []Inv /\ NeverGoesBack
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, NeverTears, IsFresh
<1> QED BY <1>1, Step, PTL DEF Spec, NeverGoesBack
=============================================================================
