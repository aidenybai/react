------------------------------- MODULE Focus --------------------------------
(***************************************************************************)
(* Inputs with keys come, go and change places.  The one with the focus    *)
(* keeps it, with its selection, for as long as it is on the page, and no  *)
(* handler learns of what a commit did in between.                         *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANT Count  \* how many inputs there are

VARIABLES
    order,   \* the inputs on the page
    focus,   \* the one with the focus, 0 for none
    caret,   \* where its selection begins
    told     \* how often onFocus was called in the last step

vars == <<order, focus, caret, told>>

Inputs == 1..Count
Orders ==
    {list \in UNION {[1..length -> Inputs] : length \in 0..Count} :
        \A i, j \in DOMAIN list : list[i] = list[j] => i = j}
Range(list) == {list[i] : i \in DOMAIN list}

Init == order \in Orders /\ focus = 0 /\ caret = 0 /\ told = 0

Render(list) ==
    /\ order' = list
    /\ focus' = IF focus \in Range(list) THEN focus ELSE 0
    /\ caret' = IF focus \in Range(list) THEN caret ELSE 0
    /\ told' = 0

(* A click into an input at one of its characters. *)
Enter(input, at) ==
    /\ input \in Range(order)
    /\ focus' = input
    /\ caret' = at
    /\ told' = IF focus = input THEN 0 ELSE 1
    /\ UNCHANGED order

Next ==
    \/ \E list \in Orders : Render(list)
    \/ \E input \in Inputs, at \in 0..2 : Enter(input, at)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ order \in Orders
    /\ focus \in Inputs \cup {0}
    /\ caret \in 0..2
    /\ told \in 0..1

IsOnThePage == focus # 0 => focus \in Range(order)

KeepsTheFocus ==
    [][(focus \in Range(order') /\ told' = 0) => focus' = focus]_vars
=============================================================================
