------------------------------ MODULE Placement ------------------------------
(***************************************************************************)
(* How React turns one list of children into another with few moves. The   *)
(* render phase goes through the new list once and keeps the largest old   *)
(* index so far: a child whose old index is smaller moves, the others stay *)
(* where they are. The commit phase goes through it once more and inserts  *)
(* each child that moved or is new before the next one that stays. After   *)
(* that the host has the new list, whatever the old one was.               *)
(***************************************************************************)
EXTENDS Integers

CONSTANTS
    Count,  \* children in the new list
    Before  \* children in the old list

VARIABLES
    from,    \* the old index of each new child, or 0 for a new one
    phase,   \* "start", "render", "commit" or "done"
    next,    \* the child to look at
    last,    \* the largest old index of a child that stays
    stays,   \* the children that keep their place
    order    \* <<a, b>> when the node of a comes before the node of b

vars == <<from, phase, next, last, stays, order>>

Child == 1..Count

Init ==
    /\ from = [child \in Child |-> 0]
    /\ phase = "start"
    /\ next = 1
    /\ last = 0
    /\ stays = {}
    /\ order = {}

(* The app renders a new list. No key occurs twice in it. *)
Begin ==
    /\ phase = "start"
    /\ phase' = "render"
    /\ from' \in [Child -> 0..Before]
    /\ \A a, b \in Child : from'[a] = from'[b] /\ from'[a] # 0 => a = b
    /\ order' = {pair \in Child \X Child :
                    from'[pair[1]] # 0 /\ from'[pair[1]] < from'[pair[2]]}
    /\ UNCHANGED <<next, last, stays>>

(* `placeChild` for one child. *)
Reconcile ==
    /\ phase = "render"
    /\ next <= Count
    /\ next' = next + 1
    /\ IF from[next] > last
       THEN stays' = stays \cup {next} /\ last' = from[next]
       ELSE UNCHANGED <<stays, last>>
    /\ UNCHANGED <<from, phase, order>>

Complete ==
    /\ phase = "render"
    /\ next > Count
    /\ phase' = "commit"
    /\ next' = 1
    /\ UNCHANGED <<from, last, stays, order>>

(* The next child that has its place, as `getHostSibling` finds it. *)
IsAnchor(anchor) ==
    /\ anchor \in stays
    /\ next < anchor
    /\ \A child \in stays : next < child => anchor <= child

Others == {pair \in order : pair[1] # next /\ pair[2] # next}

InsertBefore(anchor) ==
    Others
      \cup {pair \in Child \X Child :
               /\ pair[1] = next
               /\ pair[2] # next
               /\ pair[2] = anchor \/ <<anchor, pair[2]>> \in order}
      \cup {pair \in Child \X Child :
               /\ pair[2] = next
               /\ pair[1] # next
               /\ <<pair[1], anchor>> \in order}

(* The nodes that are in the host. A new child has none until it is placed. *)
Present == {child \in Child : from[child] # 0 \/ child < next}

Append ==
    Others \cup {pair \in Child \X Child :
                    pair[1] \in Present /\ pair[1] # next /\ pair[2] = next}

(* `commitPlacement` for one child, if it moves. *)
Place ==
    /\ phase = "commit"
    /\ next <= Count
    /\ next' = next + 1
    /\ \/ next \in stays /\ order' = order
       \/ /\ next \notin stays
          /\ \/ \E anchor \in Child : IsAnchor(anchor) /\ order' = InsertBefore(anchor)
             \/ (\A child \in stays : child < next) /\ order' = Append
    /\ UNCHANGED <<from, phase, last, stays>>

Finish ==
    /\ phase = "commit"
    /\ next > Count
    /\ phase' = "done"
    /\ UNCHANGED <<from, next, last, stays, order>>

Work == Reconcile \/ Complete \/ Place \/ Finish

Next == Begin \/ Work

Spec == Init /\ [][Next]_vars /\ WF_vars(Work)
-----------------------------------------------------------------------------
TypeOK ==
    /\ from \in [Child -> 0..Before]
    /\ phase \in {"start", "render", "commit", "done"}
    /\ next \in 1..Count + 1
    /\ last \in 0..Before
    /\ stays \subseteq Child
    /\ order \subseteq Child \X Child

(* Every child is in the host, in the order of the new list. *)
EndsWithTheNewList ==
    phase = "done" =>
        \A a, b \in Child : a < b => <<a, b>> \in order /\ <<b, a>> \notin order

(* Children that stay were in the same order before, so no move is missing. *)
StaysInOrder == \A a, b \in stays : a < b => from[a] < from[b]

(* A list whose children keep their order needs no move. *)
MovesNothingInOrder ==
    phase \in {"commit", "done"} /\ (\A a, b \in Child : a < b => 0 < from[a] /\ from[a] < from[b])
        => \A child \in Child : from[child] # 0 => child \in stays

Terminates == phase = "render" ~> phase = "done"
=============================================================================
