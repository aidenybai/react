----------------------------- MODULE EnterLeave -----------------------------
(***************************************************************************)
(* The pointer moves over a React tree with a portal and another root.     *)
(* Enter handlers push an element and leave handlers pop it, so the stack  *)
(* is the way through the React tree to the element under the pointer.     *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANT Limit  \* how many moves there are

VARIABLES
    pointer,  \* the element under the pointer, 0 outside the window
    open,     \* the elements that were entered and not left
    moves

vars == <<pointer, open, moves>>

(* 1 > 2 > 3, a portal in 2 with 4 > 5, and another root beside it with 6. *)
Path == [element \in 0..6 |->
    CASE element = 0 -> <<>>
      [] element = 1 -> <<1>>
      [] element = 2 -> <<1, 2>>
      [] element = 3 -> <<1, 2, 3>>
      [] element = 4 -> <<1, 2, 4>>
      [] element = 5 -> <<1, 2, 4, 5>>
      [] element = 6 -> <<6>>]

(* How many elements stay open: those which both paths begin with. *)
Common(from, to) ==
    LET IsCommon(i) == i <= Len(from) /\ i <= Len(to) /\ from[i] = to[i]
    IN  IF ~IsCommon(1) THEN 0
        ELSE IF ~IsCommon(2) THEN 1
        ELSE IF ~IsCommon(3) THEN 2
        ELSE IF ~IsCommon(4) THEN 3
        ELSE 4

Init == pointer = 0 /\ open = <<>> /\ moves = 0

Move(to) ==
    /\ moves < Limit
    /\ to # pointer
    /\ LET common == Common(Path[pointer], Path[to])
       IN  open' = SubSeq(open, 1, common) \o SubSeq(Path[to], common + 1, Len(Path[to]))
    /\ pointer' = to
    /\ moves' = moves + 1

Next == \E to \in 0..6 : Move(to)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK == pointer \in 0..6 /\ open \in Seq(1..6) /\ moves \in 0..Limit

IsWayToPointer == open = Path[pointer]

(* Nothing is entered twice without a leave between. *)
EntersOnce == \A i, j \in DOMAIN open : open[i] = open[j] => i = j

(* A move within an element doesn't leave it. *)
StaysInParents ==
    [][\A i \in DOMAIN open :
        i <= Common(Path[pointer], Path[pointer']) => open'[i] = open[i]]_vars
=============================================================================
