---------------------------- MODULE ActionQueue ----------------------------
(***************************************************************************)
(* The actions of one useActionState.  React runs them one after another   *)
(* in the order of dispatch, and gives each the result of the one before.  *)
(* The first error cancels all that wait, and nothing runs after it.       *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANT Limit  \* how many times the user dispatches

VARIABLES
    waiting,   \* the payloads that were dispatched and haven't started
    running,   \* the payload of the action that runs, or 0
    result,    \* the payloads whose actions returned, in order: the state
    failed,    \* whether an action threw
    count      \* how many payloads there are

vars == <<waiting, running, result, failed, count>>

Init ==
    /\ waiting = <<>>
    /\ running = 0
    /\ result = <<>>
    /\ failed = FALSE
    /\ count = 0

(* Payloads are 1, 2, 3, so that the order shows. *)
Dispatch ==
    /\ count < Limit
    /\ ~failed
    /\ count' = count + 1
    /\ IF running = 0
       THEN running' = count + 1 /\ waiting' = waiting
       ELSE running' = running /\ waiting' = Append(waiting, count + 1)
    /\ UNCHANGED <<result, failed>>

(* After an error, a dispatch does nothing. *)
DispatchAfterError ==
    /\ count < Limit
    /\ failed
    /\ count' = count + 1
    /\ UNCHANGED <<waiting, running, result, failed>>

(* The action gets `result`, and React starts the next one at once. *)
Return ==
    /\ running # 0
    /\ result' = Append(result, running)
    /\ IF waiting = <<>>
       THEN running' = 0 /\ waiting' = waiting
       ELSE running' = Head(waiting) /\ waiting' = Tail(waiting)
    /\ UNCHANGED <<failed, count>>

Throw ==
    /\ running # 0
    /\ running' = 0
    /\ waiting' = <<>>
    /\ failed' = TRUE
    /\ UNCHANGED <<result, count>>

Next == Dispatch \/ DispatchAfterError \/ Return \/ Throw

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ waiting \in Seq(Nat)
    /\ running \in Nat
    /\ result \in Seq(Nat)
    /\ failed \in BOOLEAN
    /\ count \in Nat

(* The state is the fold of all payloads up to now: none is lost, runs twice or overtakes. *)
InOrder == \A n \in DOMAIN result : result[n] = n

(* While nothing failed, every payload is done, runs or waits, in this order. *)
NoneLost ==
    ~failed =>
        /\ running = 0 => waiting = <<>> /\ count = Len(result)
        /\ running # 0 =>
              /\ running = Len(result) + 1
              /\ count = running + Len(waiting)
              /\ \A n \in DOMAIN waiting : waiting[n] = running + n

StopsAtError == failed => running = 0 /\ waiting = <<>>
=============================================================================
