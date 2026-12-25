----------------------------- MODULE RowParser -----------------------------
(***************************************************************************)
(* The parser of the client gets the bytes of a response in pieces of any    *)
(* size. What it has read depends only on how many bytes came, and not on     *)
(* where the network cut them: a row is there once its last byte is. If the   *)
(* connection closes early, exactly the rows that aren't there fail.          *)
(***************************************************************************)
EXTENDS Integers

CONSTANTS Row,   \* the rows, each named by the place of its last byte
          Size   \* the number of bytes

VARIABLES
    received,  \* how many bytes came
    row        \* what a reader of each row got

vars == <<received, row>>

Init ==
    /\ received = 0
    /\ row = [id \in Row |-> "waiting"]

Receive(count) ==
    /\ received + count <= Size
    /\ \A id \in Row : row[id] # "error"
    /\ received' = received + count
    /\ row' = [id \in Row |-> IF id <= received' THEN "value" ELSE "waiting"]

Close ==
    /\ received' = received
    /\ row' = [id \in Row |-> IF row[id] = "waiting" THEN "error" ELSE row[id]]

Next == Close \/ \E count \in 1..Size : Receive(count)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ received \in 0..Size
    /\ row \in [Row -> {"waiting", "value", "error"}]

(* Any two ways to cut the same bytes give the same rows. *)
OnlyBytesCount == \A id \in Row : row[id] = "value" <=> id <= received

SettlesOnce == [][\A id \in Row : row[id] # "waiting" => row'[id] = row[id]]_vars
=============================================================================
