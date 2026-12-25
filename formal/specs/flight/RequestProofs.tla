--------------------------- MODULE RequestProofs ---------------------------
EXTENDS Request, TLAPS

ASSUME PromiseType == 0 \notin Promise

Inv == TypeOK /\ CompleteAtEnd /\ Faithful /\ NothingIsLeft

LEMMA RowType == 0 \in Row /\ Promise \subseteq Row
BY DEF Row

LEMMA Start == Init => Inv
BY PromiseType, RowType
   DEF Init, Inv, TypeOK, Rows, Outcome, CompleteAtEnd, Faithful, NothingIsLeft

(* A step that writes keeps everything, whether or not it aborts. *)
LEMMA WriteKeeps ==
    ASSUME Inv, Write, promise' = promise, aborted' \in BOOLEAN, aborted => aborted'
    PROVE  Inv'
<1>1. TypeOK'
  BY DEF Inv, TypeOK, Write
<1>2. CompleteAtEnd'
  <2> SUFFICES ASSUME ending' = "complete" PROVE Written(row')
    BY DEF CompleteAtEnd, Written, Known
  <2>1. CASE ending = "no"
    BY <2>1 DEF Write
  <2>2. CASE ending # "no"
    <3>1. ending = "complete" /\ Written(row)
      BY <2>2 DEF Write, Inv, CompleteAtEnd
    <3>2. \A id \in Row : row'[id] = row[id]
      BY <2>2 DEF Write
    <3> QED BY <3>1, <3>2, RowType DEF Written, Known
  <2> QED BY <2>1, <2>2
<1>3. Faithful'
  <2> SUFFICES ASSUME NEW id \in Promise
               PROVE  /\ row'[id] = "value" => promise[id] = "value"
                      /\ row'[id] = "error" => promise[id] = "error" \/ aborted'
    BY DEF Faithful
  <2>1. id \in Row /\ id # 0
    BY PromiseType, RowType
  <2>2. CASE row[id] = "none" /\ ending = "no"
    <3>1. row'[id] = "none" \/ row'[id] = promise[id] \/ (aborted' /\ row'[id] = "error")
      BY <2>1, <2>2 DEF Write, MayGet
    <3> QED BY <3>1
  <2>3. CASE ~(row[id] = "none" /\ ending = "no")
    <3>1. row'[id] = row[id]
      BY <2>1, <2>3 DEF Write
    <3> QED BY <3>1 DEF Inv, Faithful
  <2> QED BY <2>2, <2>3
<1>4. NothingIsLeft'
  <2> SUFFICES ASSUME ending' = "no", ~busy', room'
               PROVE  /\ \A id \in Row : (Due(id))' /\ Known(row', id) => row'[id] # "none"
                      /\ ~aborted'
    BY DEF NothingIsLeft, Known
  <2>1. \A id \in Row : (Due(id))' /\ Known(row', id) => row'[id] # "none"
    BY DEF Write
  <2>2. ~Written(row')
    BY DEF Write
  <2> QED BY <2>1, <2>2 DEF Written, Due
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Inv

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. CASE Work
  BY <1>1, WriteKeeps DEF Work, Inv, TypeOK
<1>2. CASE Abort
  BY <1>2, WriteKeeps DEF Abort, Inv, TypeOK
<1>3. CASE Cancel
  BY <1>3 DEF Cancel, Inv, TypeOK, CompleteAtEnd, Faithful, NothingIsLeft
<1>4. ASSUME NEW id \in Promise, NEW outcome \in Outcome, Settle(id, outcome) PROVE Inv'
  <2>1. TypeOK'
    BY <1>4 DEF Settle, Inv, TypeOK
  <2>2. CompleteAtEnd'
    BY <1>4 DEF Settle, Inv, CompleteAtEnd, Written, Known
  <2>3. Faithful'
    BY <1>4 DEF Settle, Inv, TypeOK, Faithful
  <2>4. NothingIsLeft'
    BY <1>4 DEF Settle, NothingIsLeft
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Inv
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars, Inv, TypeOK, CompleteAtEnd, Written, Known, Faithful, NothingIsLeft, Due
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Safety == Spec => []Inv
BY Start, Step, PTL DEF Spec

LEMMA StepOnce ==
    TypeOK /\ [Next]_vars =>
        /\ \A id \in Row : row[id] # "none" => row'[id] = row[id]
        /\ ending # "no" => ending' = ending /\ row' = row
<1> SUFFICES ASSUME TypeOK, [Next]_vars
             PROVE  /\ \A id \in Row : row[id] # "none" => row'[id] = row[id]
                    /\ ending # "no" => ending' = ending /\ row' = row
  OBVIOUS
<1>1. ASSUME Write
      PROVE  /\ \A id \in Row : row[id] # "none" => row'[id] = row[id]
             /\ ending # "no" => ending' = ending /\ row' = row
  <2>1. \A id \in Row : row[id] # "none" => row'[id] = row[id]
    BY <1>1 DEF Write
  <2>2. ASSUME ending # "no" PROVE ending' = ending /\ row' = row
    <3>1. \A id \in Row : row'[id] = row[id]
      BY <1>1, <2>2 DEF Write
    <3>2. row \in Rows /\ row' \in Rows
      BY <1>1 DEF Write, TypeOK
    <3>3. row' = row
      BY <3>1, <3>2 DEF Rows
    <3> QED BY <1>1, <2>2, <3>3 DEF Write
  <2> QED BY <2>1, <2>2
<1>2. CASE Work \/ Abort
  BY <1>1, <1>2 DEF Work, Abort
<1>3. CASE Cancel
  BY <1>3 DEF Cancel
<1>4. ASSUME NEW id \in Promise, NEW outcome \in Outcome, Settle(id, outcome)
      PROVE  row' = row /\ ending' = ending
  BY <1>4 DEF Settle
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars
<1> QED BY <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Once == Spec => SentOnce /\ FinalAtEnd
<1>1. Inv => TypeOK
  BY DEF Inv
<1>2. TypeOK /\ [Next]_vars =>
        /\ [\A id \in Row : row[id] # "none" => row'[id] = row[id]]_vars
        /\ [ending # "no" => ending' = ending /\ row' = row]_vars
  BY StepOnce
<1> QED BY Safety, <1>1, <1>2, PTL DEF SentOnce, FinalAtEnd, Spec
=============================================================================
