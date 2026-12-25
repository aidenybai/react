----------------------------- MODULE RevealOrder -----------------------------
(***************************************************************************)
(* A SuspenseList that mounts with rows whose data comes in any order. It  *)
(* shows the rows in the order that it is asked for: from the first, all   *)
(* together, or as they come. In a "backwards" list the first child is the *)
(* last on the page, and the legacy one starts at the last child. `tail`   *)
(* says how many of the others show their fallback. A row that is on the   *)
(* screen stays, and no row waits for one that comes after it.             *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Count  \* how many rows there are

Row == 1..Count
Sequence == {"forwards", "backwards", "unstable_legacy-backwards"}
Order == Sequence \cup {"together", "independent"}
Tail == {"visible", "collapsed", "hidden"}

VARIABLES
    order, tail,  \* what the list is asked for
    loaded,       \* the rows whose data is there
    shown,        \* the rows that show their content
    waiting       \* the rows that show their fallback

vars == <<order, tail, loaded, shown, waiting>>

(* The rows that have to show with `row`, or before it. *)
Before(row) ==
    CASE order \in {"forwards", "backwards"} -> 1..row
      [] order = "unstable_legacy-backwards" -> row..Count
      [] order = "together" -> Row
      [] OTHER -> {row}

IsNext(row, rows) ==
    \A other \in rows :
        IF order = "unstable_legacy-backwards" THEN other <= row ELSE row <= other

Waiting(rows) ==
    IF order \notin Sequence \/ tail = "visible" THEN rows
    ELSE IF tail = "collapsed" THEN {row \in rows : IsNext(row, rows)}
    ELSE {}

Ready == {row \in Row : Before(row) \subseteq loaded}

Init ==
    /\ order = "none"
    /\ tail = "none"
    /\ loaded = {}
    /\ shown = {}
    /\ waiting = {}

(* The app renders the list. *)
Ask(newOrder, newTail) ==
    /\ order = "none"
    /\ order' = newOrder
    /\ tail' = newTail
    /\ UNCHANGED <<loaded, shown, waiting>>

Load(row) ==
    /\ row \in Row
    /\ loaded' = loaded \cup {row}
    /\ UNCHANGED <<order, tail, shown, waiting>>

Commit(rows) ==
    /\ order # "none"
    /\ rows \subseteq Ready
    /\ shown \subseteq rows
    /\ \A row \in rows : Before(row) \subseteq rows
    /\ shown' = rows
    /\ waiting' = Waiting(Row \ rows)
    /\ UNCHANGED <<order, tail, loaded>>

Next == \/ \E newOrder \in Order, newTail \in Tail : Ask(newOrder, newTail)
        \/ \E row \in Row : Load(row)
        \/ \E rows \in SUBSET Row : Commit(rows)

(* No data has to come. *)
Spec == Init /\ [][Next]_vars /\ WF_vars(Commit(Ready))
-----------------------------------------------------------------------------
TypeOK ==
    /\ order \in Order \cup {"none"}
    /\ tail \in Tail \cup {"none"}
    /\ order = "none" => shown = {} /\ waiting = {}
    /\ loaded \subseteq Row
    /\ shown \subseteq loaded
    /\ waiting \subseteq Row \ shown

IsInOrder == \A row \in shown : Before(row) \subseteq shown

ShowsOneFallback ==
    order \in Sequence /\ tail # "visible" =>
        \A one, other \in waiting : one = other

StaysOnTheScreen == [][shown \subseteq shown']_vars

ShowsWhatIsReady ==
    <>[](order # "none" => shown = Ready /\ waiting = Waiting(Row \ Ready))
=============================================================================
