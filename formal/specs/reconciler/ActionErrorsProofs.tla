------------------------- MODULE ActionErrorsProofs -------------------------
EXTENDS ActionErrors, TLAPS

ASSUME PlainType == Plain \in Api
ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ NoneIsMadeUp /\ OncePerComponent /\ PlainIsReported

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE PlainType, LimitType DEF Inv, TypeOK, NoneIsMadeUp, OncePerComponent, PlainIsReported
<1>1. ASSUME NEW api \in Api, Start(api) PROVE Inv'
  BY <1>1 DEF Start, Report
<1>2. ASSUME NEW api \in Api, StartAndFail(api) PROVE Inv'
  BY <1>2 DEF StartAndFail, Report
<1>3. ASSUME NEW api \in Api, Succeed(api) PROVE Inv'
  BY <1>3 DEF Succeed, Report
<1>4. ASSUME NEW api \in Api, Fail(api) PROVE Inv'
  BY <1>4 DEF Fail, Report
<1>5. CASE Toggle
  BY <1>5 DEF Toggle, Report
<1>6. CASE Work
  BY <1>6 DEF Work, Report
<1>7. CASE UNCHANGED vars
  BY <1>7 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5, <1>6, <1>7 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY PlainType DEF Init, Inv, TypeOK, NoneIsMadeUp, OncePerComponent, PlainIsReported
<1> QED BY <1>1, Step, PTL DEF Spec

THEOREM Silent == Spec => HiddenIsSilent
<1>1. [Next]_vars => [hidden' => \A api \in Api \ {Plain} : reported'[api] = reported[api]]_vars
  BY DEF Next, Start, StartAndFail, Succeed, Fail, Toggle, Work, Report, vars
<1> QED BY <1>1, PTL DEF Spec, HiddenIsSilent
=============================================================================
