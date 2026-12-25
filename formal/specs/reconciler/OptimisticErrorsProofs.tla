----------------------- MODULE OptimisticErrorsProofs -----------------------
EXTENDS OptimisticErrors, TLAPS

Inv == TypeOK /\ EntriesStay /\ NothingMadeUp

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE DEF Inv, TypeOK, EntriesStay, NothingMadeUp
<1>1. CASE Click
  BY <1>1 DEF Click
<1>2. CASE Send
  BY <1>2 DEF Send
<1>3. ASSUME NEW isError \in BOOLEAN, Answer(isError) PROVE Inv'
  BY <1>3 DEF Answer
<1>4. CASE Commit
  BY <1>4 DEF Commit
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, EntriesStay, NothingMadeUp
<1> QED BY <1>1, Step, PTL DEF Spec
=============================================================================
