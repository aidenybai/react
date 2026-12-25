-------------------------- MODULE HydrationNested ---------------------------
(***************************************************************************)
(* A boundary of the server inside another one.  The inner one can't be    *)
(* hydrated before the outer one, and neither before its code is there.    *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit
ASSUME ConstantType == Limit \in Nat

Part == {"outer", "inner"}
State == {"server", "client", "fallback", "none"}

VARIABLES
    updates,  \* how many updates there were
    urgent,   \* whether one of them can't wait
    loaded,   \* the parts whose code is there
    shown,    \* the update that the page shows
    content   \* what each part shows, "none" inside a fallback

vars == <<updates, urgent, loaded, shown, content>>

(* What the page may show at all.  An urgent update may show a fallback for   *)
(* code that is there, as `use` learns that only in a microtask.             *)
Allowed(s, c) ==
    /\ c["outer"] \in {"server", "client", "fallback"}
    /\ c["outer"] = "fallback" <=> c["inner"] = "none"
    /\ c["outer"] = "server" => c["inner"] = "server"
    /\ c["inner"] = "server" => s = 0
    /\ \A p \in Part : c[p] = "client" => p \in loaded'
    /\ \A p \in Part : c[p] = "fallback" => urgent'

Init ==
    /\ updates = 0 /\ urgent = FALSE /\ loaded = {}
    /\ shown = 0 /\ content = [p \in Part |-> "server"]

(* A part that is hydrated stays so. *)
Work ==
    \/ UNCHANGED <<shown, content>>
    \/ /\ shown' \in shown..updates'
       /\ content' \in [Part -> State]
       /\ Allowed(shown', content')
       /\ \A p \in Part : content[p] = "client" => content'[p] = "client"

Next ==
    /\ updates' \in {updates, updates + 1} /\ updates' <= Limit
    /\ urgent' \in (IF updates' = updates THEN {urgent} ELSE {urgent, TRUE})
    /\ loaded' \in SUBSET Part /\ loaded \subseteq loaded'
    /\ Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ updates \in 0..Limit /\ shown \in 0..updates
    /\ urgent \in BOOLEAN /\ loaded \in SUBSET Part
    /\ content \in [Part -> State]

FromOutsideToInside == content["outer"] = "server" => content["inner"] = "server"

ServerContentIsOld == \A p \in Part : content[p] = "server" => shown = 0

ClientNeedsCode == \A p \in Part : content[p] = "client" => p \in loaded

FallbackIsUrgent == \A p \in Part : content[p] \in {"fallback", "none"} => urgent
=============================================================================
