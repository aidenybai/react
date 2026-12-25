----------------------------- MODULE GestureTwo -----------------------------
(***************************************************************************)
(* Two gestures that overlap.  The screen shows the end state of each one  *)
(* that ends past its middle, once, and the state from before in the end.  *)
(***************************************************************************)
CONSTANTS Name, First, None
ASSUME Constants == First \in Name /\ None \notin Name

VARIABLES
    phase,  \* of each gesture: "none", "active" or "ended"
    due,    \* the gestures whose end state has to show yet
    shown   \* the gesture whose end state is on the screen

vars == <<phase, due, shown>>

Init == phase = [n \in Name |-> "none"] /\ due = {} /\ shown = None

Start(n) ==
    /\ phase[n] = "none" /\ (n = First \/ phase[First] # "none")
    /\ phase' = [phase EXCEPT ![n] = "active"]
    /\ UNCHANGED <<due, shown>>

(* The end state may be ready to show at once. *)
End(n) ==
    /\ phase[n] = "active"
    /\ phase' = [phase EXCEPT ![n] = "ended"]
    /\ \/ due' \in {due, due \cup {n}} /\ UNCHANGED shown
       \/ due = {} /\ shown' = n /\ UNCHANGED due

Commit(n) ==
    /\ n \in due
    /\ due' = due \ {n}
    /\ shown' = n
    /\ UNCHANGED phase

Revert == due = {} /\ shown' = None /\ UNCHANGED <<phase, due>>

Next == Revert \/ \E n \in Name : Start(n) \/ End(n) \/ Commit(n)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ phase \in [Name -> {"none", "active", "ended"}]
    /\ due \in SUBSET Name
    /\ shown \in Name \cup {None}

OnlyEndedGesturesShow ==
    /\ \A n \in due : phase[n] = "ended"
    /\ shown # None => phase[shown] = "ended"

ShowsOnce == shown \notin due
=============================================================================
