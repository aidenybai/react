--------------------------- MODULE GestureCommit ---------------------------
(***************************************************************************)
(* A gesture shows in a view transition, not on the screen.  If it ends    *)
(* past its middle, the screen shows its end state once, and then what the *)
(* action of the gesture asked for.  Otherwise it never shows it.          *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit, Swiped
ASSUME ConstantTypes == Limit \in Nat /\ Swiped \in Nat /\ Swiped > Limit

VARIABLES
    phase,  \* of the last gesture: "none", "active" or "ended"
    count,  \* the state that actions asked for
    shown,  \* the state on the screen
    due     \* whether the end state of the gesture has to show yet

vars == <<phase, count, shown, due>>

Init == phase = "none" /\ count = 0 /\ shown = 0 /\ due = FALSE

Start ==
    /\ phase # "active" /\ ~due /\ shown = count
    /\ phase' = "active"
    /\ UNCHANGED <<count, shown, due>>

End ==
    /\ phase = "active"
    /\ phase' = "ended"
    /\ count' \in {count, count + 1} /\ count' <= Limit
    /\ \/ due' \in BOOLEAN /\ UNCHANGED shown
       \/ due' = FALSE /\ shown' = Swiped

Commit ==
    /\ phase = "ended"
    /\ shown' = IF due THEN Swiped ELSE count
    /\ due' = FALSE
    /\ UNCHANGED <<phase, count>>

Next == Start \/ End \/ Commit

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ phase \in {"none", "active", "ended"}
    /\ count \in 0..Limit
    /\ shown \in 0..Limit \cup {Swiped}
    /\ due \in BOOLEAN

(* While a gesture goes on, the screen has the state from before. *)
ActiveIsNotShown == phase # "ended" => shown = count /\ ~due

(* An end state that is due comes before everything else. *)
EndStateFirst == [][due /\ shown' # shown => shown' = Swiped]_vars
=============================================================================
