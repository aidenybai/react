------------------------------- MODULE Stream -------------------------------
(***************************************************************************)
(* An async iterable that goes from the server to the client. The reader on   *)
(* the client gets each item once and in order, then the end: the return      *)
(* value, or an error. An abort is an error after the items that were taken    *)
(* from the source. No call of `next` stays without an answer after the end.   *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit  \* how many items the source has at most

VARIABLES
    yielded,  \* how many items the source gave
    source,   \* "open", "done" or "error"
    aborted,
    asked,    \* how many times the reader called `next`
    got,      \* how many items the reader got
    last      \* how the reader's iterator ended

vars == <<yielded, source, aborted, asked, got, last>>

Init ==
    /\ yielded = 0
    /\ source = "open"
    /\ aborted = FALSE
    /\ asked = 0
    /\ got = 0
    /\ last = "none"

Yield ==
    /\ source = "open"
    /\ yielded < Limit
    /\ yielded' = yielded + 1
    /\ UNCHANGED <<source, aborted, asked, got, last>>

End(outcome) ==
    /\ source = "open"
    /\ source' = outcome
    /\ UNCHANGED <<yielded, aborted, asked, got, last>>

Abort ==
    /\ aborted' = TRUE
    /\ UNCHANGED <<yielded, source, asked, got, last>>

(* The answers that are there come in the same step as the call. *)
Answer ==
    /\ got' \in got..yielded
    /\ got' <= asked'
    /\ last = "done" \/ last = "error" => got' = got /\ last' = last
    /\ last = "none" =>
        \/ last' = "none"
        \/ got' < asked' /\ last' = "done" /\ source = "done" /\ got' = yielded
        \/ got' < asked' /\ last' = "error" /\ source = "error" /\ got' = yielded
        \/ got' < asked' /\ last' = "error" /\ aborted

Ask ==
    /\ asked' = asked + 1
    /\ Answer
    /\ UNCHANGED <<yielded, source, aborted>>

Deliver ==
    /\ asked' = asked
    /\ Answer
    /\ UNCHANGED <<yielded, source, aborted>>

Next == Yield \/ Abort \/ Ask \/ Deliver \/ \E outcome \in {"done", "error"} : End(outcome)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ yielded \in 0..Limit
    /\ source \in {"open", "done", "error"}
    /\ aborted \in BOOLEAN
    /\ asked \in Nat
    /\ got \in 0..yielded
    /\ last \in {"none", "done", "error"}

NothingIsLost == last = "done" => got = yielded /\ source = "done"
ErrorHasACause == last = "error" => aborted \/ (source = "error" /\ got = yielded)
OnlyAnswers == got <= asked
EndsOnce == [][last # "none" => last' = last /\ got' = got]_vars

(* For TLC: a reader that calls `next` a few times. *)
Few == asked <= Limit + 2
=============================================================================
