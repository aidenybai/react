----------------------------- MODULE FormAction -----------------------------
(***************************************************************************)
(* A form whose action is a function.  Each submission calls the action    *)
(* once with the fields of that moment.  The status is pending from then   *)
(* until every action has ended, and then the fields go back to their      *)
(* defaults.                                                               *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Count,  \* how many texts the field can have, 1 is its default
    Places   \* how many submissions there can be at a time

VARIABLES
    text,     \* what the field has
    running,  \* in each slot the text and the action of a submission that hasn't ended
    status    \* the text that `useFormStatus` tells, 0 when nothing is pending

vars == <<text, running, status>>

Texts == 1..Count
(* That of the form, and that of the button. *)
Actions == 1..2
None == <<0, 0>>
IsRunning(slot) == running[slot] # None

Init == text = 1 /\ running = [slot \in 1..Places |-> None] /\ status = 0

Type(value) == text' = value /\ UNCHANGED <<running, status>>

Submit(slot, action) ==
    /\ ~IsRunning(slot)
    /\ running' = [running EXCEPT ![slot] = <<text, action>>]
    /\ status' = text
    /\ UNCHANGED text

(* The last one that ends lets React show the end, now or later. *)
End(slot) ==
    /\ IsRunning(slot)
    /\ running' = [running EXCEPT ![slot] = None]
    /\ \/ UNCHANGED <<text, status>>
       \/ (\A other \in 1..Places : running'[other] = None) /\ text' = 1 /\ status' = 0

Settle ==
    /\ \A slot \in 1..Places : ~IsRunning(slot)
    /\ status # 0
    /\ text' = 1
    /\ status' = 0
    /\ UNCHANGED running

Next ==
    \/ \E value \in Texts : Type(value)
    \/ \E slot \in 1..Places, action \in Actions : Submit(slot, action)
    \/ \E slot \in 1..Places : End(slot)
    \/ Settle

Spec == Init /\ [][Next]_vars /\ WF_vars(Settle)
-----------------------------------------------------------------------------
TypeOK ==
    /\ text \in Texts
    /\ running \in [1..Places -> (Texts \X Actions) \cup {None}]
    /\ status \in Texts \cup {0}

PendingWhileRunning == (\E slot \in 1..Places : IsRunning(slot)) => status # 0

(* The fields and the action of a submission stay as they were until it ends. *)
KeepsSent ==
    [][\A slot \in 1..Places : IsRunning(slot) => running'[slot] \in {running[slot], None}]_vars

EndsPending ==
    (\A slot \in 1..Places : ~IsRunning(slot))
        ~> (status = 0 \/ \E slot \in 1..Places : IsRunning(slot))
=============================================================================
