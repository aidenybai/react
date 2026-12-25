------------------------------- MODULE Writer -------------------------------
(***************************************************************************)
(* The byte writer of a stream config. It gets chunks of any size, and      *)
(* gives a destination fewer and larger writes: a small chunk goes to a     *)
(* view of `view` bytes, which is sent when it is full, and a chunk larger  *)
(* than the view is sent as it is. Bytes have the number of their place in  *)
(* the output, so a write is the interval of the bytes in it.               *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS
    Views,   \* how many bytes a view may have
    Chunks   \* the sizes of the chunks

VARIABLES
    view,    \* how many bytes the view has
    given,   \* how many bytes the writer got
    sent,    \* how many of them the destination got, in order
    writes   \* the first and the last byte of each write of the last step

vars == <<view, given, sent, writes>>

(* `list` sends the bytes after `from` up to `to`, in order and without a hole. *)
Joins(list, from, to) ==
    /\ list = <<>> => from = to
    /\ list # <<>> => list[1][1] = from + 1 /\ list[Len(list)][2] = to
    /\ \A i \in 1..Len(list) : list[i][1] <= list[i][2]
    /\ \A i \in 1..(Len(list) - 1) : list[i + 1][1] = list[i][2] + 1

Init == view \in Views /\ given = 0 /\ sent = 0 /\ writes = <<>>

(* The chunk goes to the view. A view that is full may go out now or with the next chunk. *)
WriteSmall(size) ==
    /\ size <= view
    /\ given' = given + size
    /\ \/ sent' = sent /\ writes' = <<>>
       \/ sent' = sent + view /\ writes' = <<<<sent + 1, sent + view>>>>
    /\ sent' <= given' /\ given' - sent' <= view

(* What the view holds goes first, then the chunk on its own. Node also does it with a string that *)
(* may need more bytes than a view has.                                                            *)
WriteLarge(size) ==
    /\ size > 0
    /\ given' = given + size
    /\ sent' = given'
    /\ writes' = IF given = sent THEN <<<<given + 1, given + size>>>>
                 ELSE <<<<sent + 1, given>>, <<given + 1, given + size>>>>

(* A string with characters that don't fit sends a view that isn't full. *)
WriteString(size, first) ==
    /\ size <= view
    /\ given' = given + size
    /\ sent < first /\ first <= given' /\ given' - first <= view /\ first - sent <= view
    /\ sent' = first
    /\ writes' = <<<<sent + 1, first>>>>

Write(size) ==
    /\ \/ WriteSmall(size)
       \/ WriteLarge(size)
       \/ \E first \in given..(given + size) : WriteString(size, first)

Complete ==
    /\ given' = given
    /\ sent' = given
    /\ writes' = IF given = sent THEN <<>> ELSE <<<<sent + 1, given>>>>

Next ==
    /\ view' = view
    /\ (\E size \in Chunks : Write(size)) \/ Complete

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ view \in Views
    /\ given \in Nat
    /\ sent \in Nat
    /\ writes \in Seq(Nat \X Nat)

(* The view never holds more than it has room for. *)
FitsInView == sent <= given /\ given - sent <= view

(* Every byte goes out once and in order. *)
SendsInOrder == [][Joins(writes', sent, sent')]_vars

(* Nothing is left behind once the writer is done. *)
CompletesAll == [][Complete => sent' = given']_vars

(* The bound of the finite instance. The larger views are for the checks of the source. *)
Bound == view = 4 /\ given <= 24
=============================================================================
