--------------------------- MODULE DominatorProofs ---------------------------
EXTENDS Dominator, TLAPS

ASSUME EntryType == Entry \in Block

Inv == TypeOK /\ IsDominance(dom) /\ DominatorsRan

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY EntryType DEF Init, Inv, TypeOK, IsDominance, DominatorsRan
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE Run
    <3>1. at' \in Block /\ TypeOK'
      BY <2>1 DEF Inv, TypeOK, Run
    <3>2. dom[at'] \subseteq dom[at] \cup {at'}
      BY <2>1 DEF Inv, TypeOK, Run, IsDominance
    <3>3. DominatorsRan'
      BY <2>1, <3>2 DEF Inv, Run, DominatorsRan
    <3>4. IsDominance(dom)'
      BY <2>1 DEF Inv, Run, IsDominance
    <3> QED BY <3>1, <3>3, <3>4 DEF Inv
  <2>3. CASE Compile
    <3>1. dom'[Entry] = {Entry}
      BY <2>3 DEF Compile, IsDominance
    <3> QED BY <2>3, <3>1 DEF Inv, TypeOK, Compile, DominatorsRan, IsDominance
  <2>2. CASE UNCHANGED vars
    BY <2>2 DEF Inv, TypeOK, IsDominance, DominatorsRan, vars
  <2> QED BY <2>1, <2>2, <2>3 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
