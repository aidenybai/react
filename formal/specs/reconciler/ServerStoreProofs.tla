------------------------- MODULE ServerStoreProofs --------------------------
EXTENDS ServerStore, TLAPS

Inv == TypeOK /\ ShowsTheStore /\ ShellComesFirst

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE Constants DEF Inv, TypeOK, ShowsTheStore, ShellComesFirst
<1>1. CASE Next
  BY <1>1 DEF Next
<1>2. CASE UNCHANGED vars
  BY <1>2 DEF vars
<1> QED BY <1>1, <1>2

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY Constants DEF Init, Inv, TypeOK, ShowsTheStore, ShellComesFirst
<1> QED BY <1>1, Step, PTL DEF Spec
=============================================================================
