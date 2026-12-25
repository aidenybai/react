-------------------------------- MODULE Heap --------------------------------
(***************************************************************************)
(* The queue of the scheduler: a binary heap in an array.  A push and a pop *)
(* keep the elements, and every parent comes before its children.  Then the *)
(* first element comes before all others, which is what the scheduler needs.*)
(***************************************************************************)
EXTENDS Integers, Sequences

CONSTANTS Times, Limit

ASSUME Types == Times \subseteq Int /\ Limit \in Nat

VARIABLES
    heap,   \* the array, whose elements are pairs of a time and an id
    made,   \* how many elements there were, which gives the next id
    taken   \* the element of the last pop, or the empty tuple

vars == <<heap, made, taken>>

Node == Times \X Nat

Before(a, b) == a[1] < b[1] \/ (a[1] = b[1] /\ a[2] < b[2])

(* The places are 1, 2, ... so the parent of n is n \div 2. *)
Ordered(h) == \A n \in 2..Len(h) : Before(h[n \div 2], h[n])

Nodes(h) == {h[n] : n \in 1..Len(h)}
Distinct(h) == \A m, n \in 1..Len(h) : m # n => h[m][2] # h[n][2]

Init == heap = <<>> /\ made = 0 /\ taken = <<>>

(* What a push and a pop may do with the places of the elements. *)
Holds(nodes, count) ==
    /\ heap' \in [1..count -> nodes]
    /\ Nodes(heap') = nodes
    /\ Distinct(heap')
    /\ Ordered(heap')

Push(time) ==
    /\ made < Limit
    /\ made' = made + 1
    /\ Holds(Nodes(heap) \cup {<<time, made + 1>>}, Len(heap) + 1)
    /\ taken' = <<>>

Pop ==
    /\ heap # <<>>
    /\ made' = made
    /\ taken' = heap[1]
    /\ Holds(Nodes(heap) \ {heap[1]}, Len(heap) - 1)

Next == Pop \/ \E time \in Times : Push(time)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK == heap \in Seq(Node) /\ made \in Nat

IsHeap == Ordered(heap) /\ Distinct(heap)

FirstIsLeast == \A n \in 2..Len(heap) : Before(heap[1], heap[n])

(* A pop takes the least element. *)
TakesLeast == taken = <<>> \/ \A n \in 1..Len(heap) : Before(taken, heap[n])

(* For a finite search. *)
Small == made <= 4
=============================================================================
