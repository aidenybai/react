-------------------------- MODULE RowParserProofs --------------------------
EXTENDS RowParser, TLAPS

ASSUME Types == Size \in Nat /\ Row \subseteq 1..Size

Inv == TypeOK /\ OnlyBytesCount

LEMMA Start == Init => Inv
BY Types DEF Init, Inv, TypeOK, OnlyBytesCount

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. ASSUME NEW count \in 1..Size, Receive(count) PROVE Inv'
  BY <1>1, Types DEF Receive, Inv, TypeOK, OnlyBytesCount
<1>2. CASE Close
  BY <1>2, Types DEF Close, Inv, TypeOK, OnlyBytesCount
<1>3. CASE UNCHANGED vars
  BY <1>3 DEF vars, Inv, TypeOK, OnlyBytesCount
<1> QED BY <1>1, <1>2, <1>3 DEF Next

THEOREM Safety == Spec => []Inv
BY Start, Step, PTL DEF Spec

LEMMA StepOnce ==
    Inv /\ [Next]_vars => [\A id \in Row : row[id] # "waiting" => row'[id] = row[id]]_vars
<1> SUFFICES ASSUME Inv, [Next]_vars, NEW id \in Row, row[id] # "waiting"
             PROVE  row'[id] = row[id]
  OBVIOUS
<1>1. ASSUME NEW count \in 1..Size, Receive(count) PROVE row'[id] = row[id]
  BY <1>1, Types DEF Receive, Inv, TypeOK, OnlyBytesCount
<1>2. CASE Close
  BY <1>2 DEF Close
<1>3. CASE UNCHANGED vars
  BY <1>3 DEF vars
<1> QED BY <1>1, <1>2, <1>3 DEF Next

THEOREM Once == Spec => SettlesOnce
BY Safety, StepOnce, PTL DEF Spec, SettlesOnce
=============================================================================
