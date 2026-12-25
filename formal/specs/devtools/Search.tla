------------------------------- MODULE Search -------------------------------
(***************************************************************************)
(* The search of the Components tab. The page has a component App with      *)
(* children, which mount at the end and unmount in any order. Results are   *)
(* the rows whose name matches, from the top, and the user steps through    *)
(* them.                                                                    *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS
    App,      \* the row that stays
    Children, \* the rows that come and go, each id once
    Texts     \* what the user types: a text is the set of the rows that it finds

VARIABLES
    rows,     \* what is on the screen, from the top
    used,     \* the ids that were on the screen
    searching, \* whether there is a text in the field
    text,     \* the text, or the empty set
    results,  \* the rows that match
    index,    \* the current result, or 0
    selected  \* the selected row, or 0

vars == <<rows, used, searching, text, results, index, selected>>

Find(list, t) == SelectSeq(list, LAMBDA row : row \in t)
Without(list, child) == SelectSeq(list, LAMBDA row : row # child)
Position(list, row) == IF \E i \in DOMAIN list : list[i] = row
                       THEN CHOOSE i \in DOMAIN list : list[i] = row
                       ELSE 0
Min(a, b) == IF a < b THEN a ELSE b

Init ==
    /\ rows = <<App>>
    /\ used = {}
    /\ searching = FALSE
    /\ text = {}
    /\ results = <<>>
    /\ index = 0
    /\ selected = 0

Mount(child) ==
    /\ child \notin used
    /\ used' = used \cup {child}
    /\ rows' = Append(rows, child)
    /\ results' = Find(rows', text)
    /\ index' = IF index = 0 /\ results' # <<>> THEN 1 ELSE index
    /\ UNCHANGED <<searching, text, selected>>

(* The selection moves to the parent. *)
Unmount(child) ==
    /\ Position(rows, child) # 0
    /\ rows' = Without(rows, child)
    /\ results' = Without(results, child)
    /\ index' = Min(index, Len(results'))
    /\ selected' = IF selected = child THEN App ELSE selected
    /\ UNCHANGED <<used, searching, text>>

(* The first result below the selection, or the first of all. *)
Nearest(found) ==
    LET below == {i \in DOMAIN found : Position(rows, found[i]) > Position(rows, selected)}
    IN  IF below = {} THEN 1 ELSE CHOOSE i \in below : \A j \in below : i <= j

(* A selection that still matches stays while the user goes on typing. *)
Type(t) ==
    LET found == Find(rows, t)
        kept == Position(found, selected)
        next == IF found = <<>> THEN 0
                ELSE IF searching /\ kept # 0 THEN kept
                ELSE IF index = 0 THEN Nearest(found)
                ELSE Min(index, Len(found))
    IN  /\ ~searching \/ t # text
        /\ searching' = TRUE
        /\ text' = t
        /\ results' = found
        /\ index' = next
        /\ selected' = IF next = 0 THEN selected ELSE found[next]
        /\ UNCHANGED <<rows, used>>

Clear ==
    /\ searching
    /\ searching' = FALSE
    /\ text' = {}
    /\ results' = <<>>
    /\ index' = 0
    /\ UNCHANGED <<rows, used, selected>>

GoTo(i) ==
    /\ i \in DOMAIN results
    /\ index' = i
    /\ selected' = results[i]
    /\ UNCHANGED <<rows, used, searching, text, results>>

Next_ == results # <<>> /\ GoTo(IF index < Len(results) THEN index + 1 ELSE 1)
Previous == results # <<>> /\ GoTo(IF index > 1 THEN index - 1 ELSE Len(results))

Select(row) ==
    /\ Position(rows, row) # 0
    /\ selected' = row
    /\ UNCHANGED <<rows, used, searching, text, results, index>>

Next ==
    \/ \E child \in Children : Mount(child) \/ Unmount(child)
    \/ \E t \in Texts : Type(t)
    \/ Clear \/ Next_ \/ Previous
    \/ \E row \in Children \cup {App} : Select(row)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
Rows == Children \cup {App}

TypeOK ==
    /\ rows \in Seq(Rows)
    /\ used \in SUBSET Children
    /\ searching \in BOOLEAN
    /\ text \in Texts \cup {{}}
    /\ results \in Seq(Rows)
    /\ index \in Nat
    /\ selected \in Rows \cup {0}

(* The results are the rows that a fresh search finds, in the same order. *)
Fresh == results = Find(rows, text)

(* The current result is one of them, and there is one unless there is none. *)
InRange == IF results = <<>> THEN index = 0 ELSE index \in DOMAIN results

SelectsRow == selected # 0 => \E i \in DOMAIN rows : rows[i] = selected
OnceEach == \A i, j \in DOMAIN rows : rows[i] = rows[j] => i = j
=============================================================================
