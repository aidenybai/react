------------------------------ MODULE Deferred ------------------------------
(***************************************************************************)
(* useDeferredValue.  The text follows each urgent update at once.  The    *)
(* deferred value catches up later, never goes back, and never runs ahead  *)
(* of the text.                                                            *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit

VARIABLES
    typed,     \* the last value that was set
    text,      \* the value on the screen
    deferred,  \* the deferred value on the screen
    busy       \* whether React has a task

vars == <<typed, text, deferred, busy>>

Init ==
    /\ typed = 0
    /\ text = 0
    /\ deferred = 0
    /\ busy \in BOOLEAN

IsBehind == text # typed \/ deferred # text

TypeUrgently ==
    /\ typed' = typed + 1
    /\ text' = typed + 1
    /\ deferred' = deferred
    /\ busy' = TRUE

(* A transition doesn't show at once. *)
TypeLater ==
    /\ typed' = typed + 1
    /\ busy' = TRUE
    /\ UNCHANGED <<text, deferred>>

(* A commit may show a value between, when the render started before the last one was set. *)
Work ==
    /\ busy
    /\ UNCHANGED typed
    /\ text' \in text..typed
    /\ deferred' \in deferred..text'
    /\ busy' \in BOOLEAN
    /\ IsBehind' => busy'

Next == TypeUrgently \/ TypeLater \/ Work

Spec == Init /\ [][Next]_vars

StateConstraint == typed <= Limit
-----------------------------------------------------------------------------
TypeOK ==
    /\ typed \in Nat
    /\ text \in Nat
    /\ deferred \in Nat
    /\ busy \in BOOLEAN

InOrder == deferred <= text /\ text <= typed

CatchesUp == ~busy => deferred = typed /\ text = typed

NeverGoesBack == [][deferred <= deferred' /\ text <= text']_vars
=============================================================================
