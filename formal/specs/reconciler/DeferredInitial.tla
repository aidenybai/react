-------------------------- MODULE DeferredInitial --------------------------
(***************************************************************************)
(* `useDeferredValue(value, initialValue)` in a component that opens and   *)
(* closes.  Each time it opens it may show the initial value first.  Then  *)
(* it shows a value, and never the initial one again.                      *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit

VARIABLES
    typed,    \* the last value that the user typed
    text,     \* the value that shows at once
    body,     \* what the component shows: "closed", "initial" or "value"
    value     \* its value, 0 without any

vars == <<typed, text, body, value>>

Init == typed = 0 /\ text = 0 /\ body = "closed" /\ value = 0

(* The component closes, or it opens, or it goes on. *)
Work ==
    /\ text' \in text..typed'
    /\ \/ body' = "closed" /\ value' = 0
       \/ body' = "initial" /\ value' = 0 /\ body # "value"
       \/ body' = "value" /\ value' \in 0..text' /\ (body = "value" => value' >= value)

Type == typed < Limit /\ typed' = typed + 1 /\ Work

Next == Type \/ (UNCHANGED typed /\ Work)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ typed \in Nat /\ text \in 0..typed
    /\ body \in {"closed", "initial", "value"} /\ value \in Nat

(* The deferred value lags behind the text, never before it. *)
Lags == value <= text

NeverInitialAgain == [][body = "value" => body' # "initial" /\ (body' = "value" => value' >= value)]_vars
=============================================================================
