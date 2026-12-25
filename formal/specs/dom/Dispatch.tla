------------------------------ MODULE Dispatch -------------------------------
(***************************************************************************)
(* One event after another on a page of React trees.  A page has a path    *)
(* from the target up to the outermost tree, through portals.  The         *)
(* capture handlers run from the top down, then the bubble handlers from   *)
(* the bottom up, each once.  After a handler that stops the propagation   *)
(* no other element's handler runs.                                        *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS
    Depth,   \* how many elements the path has
    Events   \* how many events there are

VARIABLES
    calls,    \* the handlers that the last event called, as numbers in the order below
    stop,     \* the handler that stopped it, 0 for none
    bubbles,  \* whether it bubbles
    count

vars == <<calls, stop, bubbles, count>>

(* Element 1 is the outermost. Number i is its capture handler, and
   2 * Depth + 1 - i its bubble handler, so the order of the calls is 1, 2, ... *)
Handlers == 1..(2 * Depth)

UpTo(handler) == [i \in 1..handler |-> i]

(* An event that doesn't bubble has the capture handlers and the one of the target. *)
End(isBubbling) == IF isBubbling THEN 2 * Depth ELSE Depth + 1

Init == calls = <<>> /\ stop = 0 /\ bubbles = TRUE /\ count = 0

Fire(handler, isBubbling) ==
    /\ count < Events
    /\ count' = count + 1
    /\ stop' = handler
    /\ bubbles' = isBubbling
    /\ \/ handler \in 1..End(isBubbling) /\ calls' = UpTo(handler)
       \/ handler \notin 1..End(isBubbling) /\ calls' = UpTo(End(isBubbling))
       \* The bubble handler of the target may still run: it isn't on another element.
       \/ handler = Depth /\ calls' = UpTo(Depth + 1)

Next == \E handler \in Handlers \cup {0}, isBubbling \in BOOLEAN : Fire(handler, isBubbling)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ calls \in Seq(Handlers)
    /\ stop \in Handlers \cup {0}
    /\ bubbles \in BOOLEAN
    /\ count \in 0..Events

Element(handler) == IF handler <= Depth THEN handler ELSE 2 * Depth + 1 - handler
IsCapture(handler) == handler <= Depth

CalledOnce == \A i, j \in DOMAIN calls : calls[i] = calls[j] => i = j

(* Capture goes down, bubble goes up, and capture comes first. *)
InOrder ==
    \A i, j \in DOMAIN calls : i < j =>
        \/ IsCapture(calls[i]) /\ ~IsCapture(calls[j])
        \/ IsCapture(calls[i]) /\ IsCapture(calls[j]) /\ Element(calls[i]) < Element(calls[j])
        \/ ~IsCapture(calls[i]) /\ ~IsCapture(calls[j]) /\ Element(calls[i]) > Element(calls[j])

(* A call at one element means that every handler before it ran. *)
NoGaps == \A i \in DOMAIN calls : \A handler \in 1..calls[i] : \E j \in 1..i : calls[j] = handler

Stops ==
    stop # 0 => \A i \in DOMAIN calls : calls[i] > stop => Element(calls[i]) = Element(stop)

Completes == count > 0 /\ stop = 0 => Len(calls) = End(bubbles)
=============================================================================
