----------------------------- MODULE ListStages -----------------------------
(***************************************************************************)
(* A SuspenseList over two renders: a prerender that a signal may stop at    *)
(* any point, whose prelude shows some rows, and a request that goes on with *)
(* the ones that were postponed. The order of the list holds over both.      *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Count  \* how many rows there are, in the order in which they may show

VARIABLES
    order,  \* "forwards", "together" or "independent"
    stage,  \* "prerender", "prelude" or "request"
    ready,  \* whether the data of each row is there
    shown,  \* whether the document shows the content of each row
    left    \* the rows that the prerender postponed

vars == <<order, stage, ready, shown, left>>

Row == 1..Count
Orders == {"forwards", "together", "independent"}
Stages == {"prerender", "prelude", "request"}

(* Whether these rows may be the ones that a document shows. *)
Fits(kind, seen, known) ==
    /\ \A row \in Row : seen[row] => known[row]
    /\ kind = "forwards" =>
        \A row, other \in Row : seen[row] /\ other < row => seen[other]
    /\ kind = "together" => \A row, other \in Row : seen[row] => seen[other]

Init ==
    /\ order \in Orders
    /\ stage = "prerender"
    /\ ready = [row \in Row |-> FALSE]
    /\ shown = [row \in Row |-> FALSE]
    /\ left = {}

Settle ==
    /\ \E row \in Row : ready' = [ready EXCEPT ![row] = TRUE]

(* The app renders the list, which has no rows before. *)
Start ==
    /\ stage = "prerender" /\ \A row \in Row : ~ready[row]
    /\ order' \in Orders
    /\ UNCHANGED <<stage, ready, shown, left>>

(* The prerender is done, or stopped. Its prelude leaves out what isn't shown. *)
Stop ==
    /\ stage = "prerender"
    /\ stage' = "prelude"
    /\ shown' \in [Row -> BOOLEAN]
    /\ Fits(order, shown', ready)
    /\ left' = {row \in Row : ~shown'[row]}
    /\ UNCHANGED <<order, ready>>

(* The request writes rows that were postponed, and takes none back. *)
Show ==
    /\ shown' \in [Row -> BOOLEAN]
    /\ Fits(order, shown', ready')
    /\ \A row \in Row : IF row \in left THEN shown[row] => shown'[row] ELSE shown'[row] = shown[row]

Resume ==
    /\ stage = "prelude"
    /\ left # {}
    /\ stage' = "request"
    /\ UNCHANGED <<order, ready, left>>
    /\ Show

Next ==
    \/ Start
    \/ Stop
    \/ Resume
    \/ /\ Settle \/ UNCHANGED ready
       /\ IF stage = "request" THEN Show ELSE shown' = shown
       /\ UNCHANGED <<order, stage, left>>

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ order \in Orders
    /\ stage \in Stages
    /\ ready \in [Row -> BOOLEAN]
    /\ shown \in [Row -> BOOLEAN]
    /\ left \in SUBSET Row

ShowsWhatIsReady == \A row \in Row : shown[row] => ready[row]

InOrder ==
    order = "forwards" => \A row, other \in Row : shown[row] /\ other < row => shown[other]

Together == order = "together" => \A row, other \in Row : shown[row] => shown[other]

(* Every row is either in the prelude or postponed. *)
NothingIsLost ==
    /\ stage = "prerender" => left = {} /\ \A row \in Row : ~shown[row]
    /\ stage # "prerender" => \A row \in Row : row \in left \/ shown[row]
    /\ stage = "prelude" => \A row \in left : ~shown[row]

(* A row after a postponed one is postponed too, or it would show too early. *)
LeavesTheEnd ==
    /\ order = "forwards" => \A row, other \in Row : row \in left /\ row < other => other \in left
    /\ order = "together" => left = {} \/ left = Row

NeverTakesBack == [][\A row \in Row : shown[row] => shown'[row]]_vars
=============================================================================
