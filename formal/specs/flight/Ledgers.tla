------------------------------ MODULE Ledgers ------------------------------
(***************************************************************************)
(* The totals of ledgers. Components add entries while the server renders   *)
(* them, also after they have waited. A capture around some of them gets a    *)
(* total, which the client can read when the response has ended: with an      *)
(* early end too. A total has only what its components added, and all of what  *)
(* was added by the components whose output has arrived.                       *)
(***************************************************************************)
(* An example. The proofs use nothing about it. `shared` is the result of a   *)
(* function that both components call, but that runs once.                     *)
Component == {"outer", "inner"}
Entry == {"a", "b", "c", "d", "shared", "sharedLater"}
(* What each component adds, or gets from `shared`, before it has an output. *)
By == [c \in Component |->
    {"shared", "sharedLater"} \cup IF c = "outer" THEN {"a", "b"} ELSE {"c", "d"}]

VARIABLES added, arrived, ended, total
vars == <<added, arrived, ended, total>>

(* There is a capture around each component. The total of the outer one has  *)
(* nothing of the inner one.                                                 *)
Totals == [Component -> SUBSET Entry]

Nothing == [c \in Component |-> {}]

(* The first components can add entries at once. *)
Init ==
    /\ added \in SUBSET Entry
    /\ arrived = {}
    /\ ended = FALSE
    /\ total = Nothing

IsRight(t) == \A c \in Component :
    /\ t[c] \subseteq added \cap By[c]
    /\ c \in arrived => t[c] = By[c]

(* Components add entries, outputs arrive, and the response can end. *)
Work ==
    /\ ~ended
    /\ added' \in SUBSET Entry /\ added \subseteq added'
    /\ arrived' \in SUBSET Component /\ arrived \subseteq arrived'
    /\ \A c \in arrived' : By[c] \subseteq added'
    /\ ended' \in BOOLEAN
    /\ total' \in Totals
    /\ IF ended' THEN IsRight(total)' ELSE total' = Nothing

(* What a component adds after the end counts for nothing. *)
Late ==
    /\ ended
    /\ added' \in SUBSET Entry /\ added \subseteq added'
    /\ UNCHANGED <<arrived, ended, total>>

Next == Work \/ Late

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ added \subseteq Entry
    /\ arrived \subseteq Component
    /\ ended \in BOOLEAN
    /\ total \in Totals

TotalsAreRight == IF ended THEN IsRight(total) ELSE total = Nothing
OutputsComeAfterEntries == \A c \in arrived : By[c] \subseteq added
TotalsAreFinal == [][ended => UNCHANGED <<ended, total>>]_vars
=============================================================================
