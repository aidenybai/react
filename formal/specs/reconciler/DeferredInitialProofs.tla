----------------------- MODULE DeferredInitialProofs -----------------------
EXTENDS DeferredInitial, TLAPS

ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ Lags

Stays == body = "value" => body' # "initial" /\ (body' = "value" => value' >= value)

LEMMA Step == Inv /\ [Next]_vars => Inv' /\ Stays
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv' /\ Stays
  OBVIOUS
<1> USE LimitType DEF Inv, TypeOK, Lags, Stays
<1>1. CASE Type
  BY <1>1 DEF Type, Work
<1>2. CASE UNCHANGED typed /\ Work
  BY <1>2 DEF Work
<1>3. CASE UNCHANGED vars
  BY <1>3 DEF vars
<1> QED BY <1>1, <1>2, <1>3 DEF Next

THEOREM Safety == Spec => []Inv /\ NeverInitialAgain
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, Lags
<1> QED BY <1>1, Step, PTL DEF Spec, NeverInitialAgain, Stays
=============================================================================
