--------------------------- MODULE LedgersProofs ---------------------------
EXTENDS Ledgers, TLAPS

THEOREM Types == Spec => []TypeOK
<1>1. Init => TypeOK
  BY DEF Init, TypeOK, Nothing, Totals
<1>2. TypeOK /\ [Next]_vars => TypeOK'
  BY DEF TypeOK, Next, Work, Late, vars
<1>. QED
  BY <1>1, <1>2, PTL DEF Spec

THEOREM Right == Spec => []TotalsAreRight
<1>1. Init => TotalsAreRight
  BY DEF Init, TotalsAreRight
<1>2. TotalsAreRight /\ [Next]_vars => TotalsAreRight'
  <2>. SUFFICES ASSUME TotalsAreRight, [Next]_vars PROVE TotalsAreRight'
    OBVIOUS
  <2>1. CASE Work
    BY <2>1 DEF Work, TotalsAreRight, IsRight
  <2>2. CASE Late
    BY <2>2 DEF Late, TotalsAreRight, IsRight
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars, TotalsAreRight, IsRight
  <2>. QED
    BY <2>1, <2>2, <2>3 DEF Next
<1>. QED
  BY <1>1, <1>2, PTL DEF Spec

THEOREM Order == Spec => []OutputsComeAfterEntries
<1>1. Init => OutputsComeAfterEntries
  BY DEF Init, OutputsComeAfterEntries
<1>2. OutputsComeAfterEntries /\ [Next]_vars => OutputsComeAfterEntries'
  BY DEF OutputsComeAfterEntries, Next, Work, Late, vars
<1>. QED
  BY <1>1, <1>2, PTL DEF Spec

THEOREM Final == Spec => TotalsAreFinal
<1>1. [Next]_vars => (ended => UNCHANGED <<ended, total>>)
  BY DEF Next, Work, Late, vars
<1>. QED
  BY <1>1, PTL DEF Spec, TotalsAreFinal
=============================================================================
