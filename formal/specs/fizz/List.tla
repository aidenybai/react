-------------------------------- MODULE List --------------------------------
(* The rows of a SuspenseList in a stream: the data of the rows comes in any order, and the rows   *)
(* are shown in the order that `revealOrder` asks for. Row 1 is the first one to show, wherever it  *)
(* is in the document, so `backwards` is like "forwards" here.                                     *)
EXTENDS Naturals

CONSTANT Count

ASSUME CountType == Count \in Nat

VARIABLES
    order,   \* "forwards", "together" or "independent"
    ready,   \* for each row, whether its data is there
    shown    \* for each row, whether its content is in the document

vars == <<order, ready, shown>>

Row == 1..Count
Orders == {"forwards", "together", "independent"}

(* Whether `row` of a list of this kind may show when the data of `known` is there. *)
Allowed(kind, known, row) ==
    CASE kind = "independent" -> known[row]
      [] kind = "together" -> \A other \in Row : known[other]
      [] OTHER -> \A before \in 1..row : known[before]

Init ==
    /\ order \in Orders
    /\ ready = [row \in Row |-> FALSE]
    /\ shown = [row \in Row |-> FALSE]

(* The app renders the list, which has no rows before. *)
Render == \A row \in Row : ~ready[row] /\ ~shown[row]

(* Data comes, or a task runs, or the reader pulls. What is allowed may take a while to show. *)
Next ==
    /\ order' = order \/ (Render /\ order' \in Orders)
    /\ ready' = ready \/ \E row \in Row : ready' = [ready EXCEPT ![row] = TRUE]
    /\ shown' \in [Row -> BOOLEAN]
    /\ \A row \in Row :
        /\ shown[row] => shown'[row]
        /\ shown'[row] => Allowed(order', ready', row)
        /\ shown'[row] /\ order' # "independent" => \A before \in 1..row : shown'[before]

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK == order \in Orders /\ ready \in [Row -> BOOLEAN] /\ shown \in [Row -> BOOLEAN]

ShowsWhatIsReady == \A row \in Row : shown[row] => ready[row]

(* No row shows before the ones that come first. *)
InOrder ==
    order # "independent" => \A row \in Row : shown[row] => \A before \in 1..row : shown[before]

(* A row of `together` waits for all of them. *)
Together == order = "together" => \A row, other \in Row : shown[row] => ready[other]

NeverTakesBack == [][\A row \in Row : shown[row] => shown'[row]]_vars
=============================================================================
