-------------------------- MODULE IndicatorProofs ---------------------------
EXTENDS Indicator, TLAPS

ASSUME ConstantTypes == Limit \in Nat

Inv == TypeOK /\ NothingAfterTheEnd

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes DEF Inv, TypeOK, NothingAfterTheEnd, Kinds
<1>1. Init => Inv
  BY DEF Init
<1>2. Inv /\ [Next]_vars => Inv'
  BY DEF Next, Show, Navigate, Arrive, End, vars
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Keeps == Spec => KeepsTheApp
<1>1. [Next]_vars
        => [ongoing = "app" /\ ongoing' # "app" => ongoing' = "none" /\ failed' = failed]_vars
  BY DEF Next, Show, Navigate, Arrive, End
<1> QED BY <1>1, PTL DEF Spec, KeepsTheApp

THEOREM Progress == Spec => Shows
<1> DEFINE Waits == ~isDone /\ ongoing = "none"
<1>1. Waits /\ [Next]_vars => Waits' \/ (isDone \/ ongoing # "none")'
  BY DEF Next, Show, Navigate, Arrive, End, vars
<1>2. Waits /\ <<Next /\ Show>>_vars => (isDone \/ ongoing # "none")'
  BY DEF Show, vars
<1>3. Waits => ENABLED <<Show>>_vars
  BY ExpandENABLED DEF Show, vars
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Spec, Shows
=============================================================================
