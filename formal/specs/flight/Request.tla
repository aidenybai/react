------------------------------ MODULE Request ------------------------------
(***************************************************************************)
(* A request of the Flight server. Row 0 is the model, and each other row    *)
(* is a promise in it. The server renders a row once its promise settles,     *)
(* writes it when the destination has room, and ends the response after the   *)
(* last row. An abort makes an error of each row that isn't rendered, so the  *)
(* client never waits for a row that doesn't come.                           *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Promise

VARIABLES
    promise,  \* what each promise settled with
    row,      \* what the client got of each row
    room,     \* whether the destination takes more
    busy,     \* whether the server has work left
    ending,   \* "no", "complete", or "cancelled" by the client
    aborted

vars == <<promise, row, room, busy, ending, aborted>>

Row == Promise \cup {0}
Outcome == {"value", "error"}
Rows == [Row -> Outcome \cup {"none"}]

(* The model tells the client about the other rows. *)
Known(rows, id) == id = 0 \/ rows[0] = "value"
Written(rows) == \A id \in Row : Known(rows, id) => rows[id] # "none"

Init ==
    /\ promise = [id \in Promise |-> "pending"]
    /\ row = [id \in Row |-> "none"]
    /\ room = TRUE
    /\ busy = TRUE
    /\ ending = "no"
    /\ aborted = FALSE

(* The rows that the server owes the client. *)
Due(id) == id = 0 \/ aborted \/ promise[id] # "pending"

(* What the client may get for a row. *)
MayGet(id, outcome) ==
    \/ outcome = IF id = 0 THEN "value" ELSE promise[id]
    \/ aborted' /\ outcome = "error"

Settle(id, outcome) ==
    /\ promise[id] = "pending"
    /\ promise' = [promise EXCEPT ![id] = outcome]
    /\ busy' \in BOOLEAN
    /\ (ending = "no" /\ room) => busy'
    /\ UNCHANGED <<row, room, ending, aborted>>

(* Writes rows while there is room. The server may only stop with every row   *)
(* written that is due, or without room.                                      *)
Write ==
    /\ row' \in Rows
    /\ \A id \in Row :
        IF row[id] = "none" /\ ending = "no"
        THEN row'[id] = "none" \/ MayGet(id, row'[id])
        ELSE row'[id] = row[id]
    /\ room' \in BOOLEAN
    /\ busy' \in BOOLEAN
    /\ ending' = IF ending = "no" /\ room' /\ Written(row') THEN "complete" ELSE ending
    /\ (ending' = "no" /\ ~busy' /\ room') => \A id \in Row : (Due(id))' /\ Known(row', id) => row'[id] # "none"

(* A task or a drain. *)
Work ==
    /\ UNCHANGED <<promise, aborted>>
    /\ Write

(* What was rendered before may still go out in the same step. *)
Abort ==
    /\ ending = "no"
    /\ UNCHANGED promise
    /\ aborted' = TRUE
    /\ Write

(* The client went away. *)
Cancel ==
    /\ ending = "no"
    /\ ending' = "cancelled"
    /\ aborted' = TRUE
    /\ busy' \in BOOLEAN
    /\ room' = FALSE
    /\ UNCHANGED <<promise, row>>

Next ==
    \/ Abort
    \/ Cancel
    \/ Work
    \/ \E id \in Promise, outcome \in Outcome : Settle(id, outcome)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ promise \in [Promise -> Outcome \cup {"pending"}]
    /\ row \in Rows
    /\ room \in BOOLEAN
    /\ busy \in BOOLEAN
    /\ ending \in {"no", "complete", "cancelled"}
    /\ aborted \in BOOLEAN

(* A response that ends has every row that the client knows about. *)
CompleteAtEnd == ending = "complete" => Written(row)

(* A value is the value of the promise, and an error has a cause. *)
Faithful ==
    \A id \in Promise :
        /\ row[id] = "value" => promise[id] = "value"
        /\ row[id] = "error" => promise[id] = "error" \/ aborted

(* An idle server has sent all that it can. After an abort that is all rows. *)
NothingIsLeft ==
    (ending = "no" /\ ~busy /\ room) =>
        /\ \A id \in Row : Due(id) /\ Known(row, id) => row[id] # "none"
        /\ ~aborted

SentOnce == [][\A id \in Row : row[id] # "none" => row'[id] = row[id]]_vars
FinalAtEnd == [][ending # "no" => ending' = ending /\ row' = row]_vars
=============================================================================
