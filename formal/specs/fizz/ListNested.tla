----------------------------- MODULE ListNested -----------------------------
(***************************************************************************)
(* A SuspenseList whose first row is a SuspenseList. The rows of the inner   *)
(* one come first here, in the order in which they may show, then the other  *)
(* rows of the outer one. Each list asks for its own order.                 *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Count,  \* how many boundaries there are
    Inner   \* how many of them are in the inner list

VARIABLES
    outer,  \* the order of each list: "forwards", "together" or "independent"
    inner,
    ready,  \* whether the data of each row is there
    shown   \* whether the document shows the content of each row

vars == <<outer, inner, ready, shown>>

Row == 1..Count
Nested == 1..Inner
Orders == {"forwards", "together", "independent"}

(* The rows of a list that has `rows`, where the ones of `first` count as one row. *)
Fits(order, rows, first, seen) ==
    /\ order = "forwards" =>
        \A row, other \in rows : seen[row] /\ other < row /\ row \notin first => seen[other]
    /\ order = "together" => \A row, other \in rows : seen[row] => seen[other]

Init ==
    /\ outer \in Orders
    /\ inner \in Orders
    /\ ready = [row \in Row |-> FALSE]
    /\ shown = [row \in Row |-> FALSE]

(* The app renders the lists, which have no rows before. *)
Render == \A row \in Row : ~ready[row] /\ ~shown[row]

Next ==
    /\ UNCHANGED <<outer, inner>> \/ (Render /\ outer' \in Orders /\ inner' \in Orders)
    /\ ready' = ready \/ \E row \in Row : ready' = [ready EXCEPT ![row] = TRUE]
    /\ shown' \in [Row -> BOOLEAN]
    /\ \A row \in Row : (shown[row] => shown'[row]) /\ (shown'[row] => ready'[row])
    /\ Fits(inner', Nested, {}, shown')
    /\ Fits(outer', Row, Nested, shown')

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ outer \in Orders
    /\ inner \in Orders
    /\ ready \in [Row -> BOOLEAN]
    /\ shown \in [Row -> BOOLEAN]

ShowsWhatIsReady == \A row \in Row : shown[row] => ready[row]

InnerIsInOrder == Fits(inner, Nested, {}, shown)
OuterIsInOrder == Fits(outer, Row, Nested, shown)

(* A row after the inner list shows only after all of it, also if the inner list has no order. *)
WaitsForTheInnerList ==
    outer = "forwards" =>
        \A row \in Row \ Nested : shown[row] => \A other \in Nested : shown[other]

(* Lists in lists that go forwards are one list. *)
IsOneList ==
    outer = "forwards" /\ inner = "forwards" =>
        \A row, other \in Row : shown[row] /\ other < row => shown[other]

(* The order of the outer list wins over the one of the inner list. *)
ShowsAllAtOnce == outer = "together" => \A row, other \in Row : shown[row] => ready[other]

NeverTakesBack == [][\A row \in Row : shown[row] => shown'[row]]_vars
=============================================================================
