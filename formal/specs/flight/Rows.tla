-------------------------------- MODULE Rows --------------------------------
(***************************************************************************)
(* The rows that a Flight client gets from the server. A row refers to      *)
(* other rows, in any order and also in cycles. Who reads a row gets its     *)
(* value in the step in which the row and all that it reaches have arrived,  *)
(* or an error in the step in which it reaches a row that failed. A reader   *)
(* gets one answer, and has it when the connection is closed at the latest.  *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Row

VARIABLES
    refs,     \* the rows that each row refers to, fixed by the server
    arrived,  \* the rows whose model is here
    failed,   \* the rows that are an error
    reader    \* what the reader of each row got

vars == <<refs, arrived, failed, reader>>

Answers == {"none", "waiting", "value", "error"}

(* A row is ready if a set of rows that have arrived has it and is closed    *)
(* under references. This needs no recursion, and holds for cycles.          *)
Ready(row, here) ==
    \E set \in SUBSET here : row \in set /\ \A other \in set : refs[other] \subseteq set

(* A row is broken unless some set has it, has no failed row, and is closed   *)
(* under the references of the rows that have arrived.                       *)
Broken(row, here, bad) ==
    ~\E set \in SUBSET (Row \ bad) :
        row \in set /\ \A other \in set \cap here : refs[other] \subseteq set

Answer(row, here, bad) ==
    IF Ready(row, here) THEN "value"
    ELSE IF Broken(row, here, bad) THEN "error"
    ELSE "waiting"

Init ==
    /\ refs \in [Row -> SUBSET Row]
    /\ arrived = {}
    /\ failed = {}
    /\ reader = [row \in Row |-> "none"]

(* Every reader hears at once, whichever row it waits for. *)
Tell(here, bad) ==
    reader' = [row \in Row |->
        IF reader[row] = "none" THEN "none" ELSE Answer(row, here, bad)]

Arrive(row) ==
    /\ row \notin arrived \cup failed
    /\ arrived' = arrived \cup {row}
    /\ Tell(arrived', failed)
    /\ UNCHANGED <<refs, failed>>

Fail(row) ==
    /\ row \notin arrived \cup failed
    /\ failed' = failed \cup {row}
    /\ Tell(arrived, failed')
    /\ UNCHANGED <<refs, arrived>>

(* The connection closes, and what isn't here never comes. *)
Close ==
    /\ failed' = Row \ arrived
    /\ Tell(arrived, failed')
    /\ UNCHANGED <<refs, arrived>>

Read(row) ==
    /\ reader[row] = "none"
    /\ reader' = [reader EXCEPT ![row] = Answer(row, arrived, failed)]
    /\ UNCHANGED <<refs, arrived, failed>>

Next == Close \/ \E row \in Row : Arrive(row) \/ Fail(row) \/ Read(row)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ refs \in [Row -> SUBSET Row]
    /\ arrived \subseteq Row
    /\ failed \subseteq Row
    /\ arrived \cap failed = {}
    /\ reader \in [Row -> Answers]

(* No reader waits for something that is known, and none hears too early. *)
NoneIsLost ==
    \A row \in Row : reader[row] # "none" => reader[row] = Answer(row, arrived, failed)

(* A value and an error exclude each other. *)
OneOutcome == \A row \in Row : ~(Ready(row, arrived) /\ Broken(row, arrived, failed))

ClosedSettles ==
    arrived \cup failed = Row => \A row \in Row : reader[row] # "waiting"

Settled(answer) == answer \in {"value", "error"}
SettlesOnce == [][\A row \in Row : Settled(reader[row]) => reader'[row] = reader[row]]_vars
=============================================================================
