--------------------------- MODULE ReadOnlyProofs ---------------------------
EXTENDS ReadOnly, TLAPS

Inv == TypeOK /\ UntouchedIsWatched /\ AccessorIsKnown /\ (~isKnown => known = {})

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, UntouchedIsWatched, AccessorIsKnown
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv, TypeOK, UntouchedIsWatched, AccessorIsKnown, Present
  <2>1. ASSUME NEW k \in Key, NEW v \in Value, Write(k, v) PROVE Inv'
    <3>1. v # None
      BY NoneIsNoValue
    <3>2. told' \subseteq Report
      BY <2>1 DEF Write
    <3> QED BY <2>1, <3>1, <3>2 DEF Write
  <2>2. ASSUME NEW k \in Key, NEW v \in Value, Add(k, v) PROVE Inv'
    <3>1. v # None
      BY NoneIsNoValue
    <3> QED BY <2>2, <3>1 DEF Add
  <2>3. ASSUME NEW k \in Key, Delete(k) PROVE Inv'
    BY <2>3 DEF Delete
  <2>4. CASE MakeReadOnly
    <3>1. told' \subseteq Report
      BY <2>4 DEF MakeReadOnly
    <3> QED BY <2>4, <3>1 DEF MakeReadOnly
  <2>5. CASE UNCHANGED vars
    BY <2>5 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Spec => NoFalseReport
<1>1. Inv /\ [Next]_vars => [ReportsTouched]_vars
  <2> SUFFICES ASSUME Inv, MakeReadOnly, NEW r \in told' PROVE r[2] \in touched
    BY DEF ReportsTouched
  <2>1. r \in Report /\ r[2] \in Key
    BY DEF MakeReadOnly, Report
  <2> QED BY <2>1 DEF MakeReadOnly, Inv, TypeOK, UntouchedIsWatched, AccessorIsKnown, Present
<1> QED BY <1>1, Safety, PTL DEF Spec, NoFalseReport
=============================================================================
