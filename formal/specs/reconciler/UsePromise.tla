----------------------------- MODULE UsePromise -----------------------------
(***************************************************************************)
(* Pages that read a promise with `use`.  A page shows the value, the      *)
(* error, or a fallback as long as React doesn't know the result.  It      *)
(* knows that of a marked promise from the start.                          *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Page,
    Good,     \* pages whose promise is resolved from the start
    Bad,      \* and those whose promise is rejected
    Marked,   \* pages whose promise has `status`
    First

ASSUME Constants ==
    /\ Good \subseteq Page /\ Bad \subseteq Page /\ Good \cap Bad = {}
    /\ Marked \subseteq Good \cup Bad
    /\ First \in Good \cap Marked

VARIABLES
    asked,    \* the pages that updates asked for so far
    result,   \* what each promise has
    page,     \* the page that shows
    body,     \* what it shows
    reported  \* the pages whose error `onCaughtError` got

vars == <<asked, result, page, body, reported>>

Init ==
    /\ asked = {First}
    /\ result = [p \in Page |-> IF p \in Good THEN "value" ELSE IF p \in Bad THEN "error" ELSE "none"]
    /\ page = First
    /\ body = "value"
    /\ reported = {}

(* A page that shows the result keeps it. *)
Work ==
    \/ UNCHANGED <<page, body, reported>>
    \/ /\ page' \in asked'
       /\ \/ body' = result[page'] /\ result[page'] # "none"
          \/ body' = "fallback" /\ page' \notin Marked /\ (page' = page => body = "fallback")
       /\ reported' = IF body' = "error" THEN reported \cup {page'} ELSE reported

Ask(p) == asked' = asked \cup {p} /\ UNCHANGED result /\ Work

Settle(p, value) ==
    /\ result[p] = "none"
    /\ result' = [result EXCEPT ![p] = value]
    /\ UNCHANGED <<asked, page, body, reported>>

Next ==
    \/ \E p \in Page : Ask(p) \/ \E value \in {"value", "error"} : Settle(p, value)
    \/ UNCHANGED <<asked, result>> /\ Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ asked \in SUBSET Page
    /\ result \in [Page -> {"none", "value", "error"}]
    /\ page \in asked
    /\ body \in {"value", "error", "fallback"}
    /\ reported \in SUBSET Page

ShowsTheResult == body # "fallback" => body = result[page]

(* "React checks these fields when `use` is called." *)
MarkedNeverSuspends == body = "fallback" => page \notin Marked

OnlyErrorsAreReported ==
    /\ \A p \in reported : result[p] = "error"
    /\ body = "error" => page \in reported
=============================================================================
