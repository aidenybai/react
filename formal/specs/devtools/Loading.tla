------------------------------ MODULE Loading ------------------------------
(***************************************************************************)
(* A part of DevTools that loads while it renders: the module that finds    *)
(* names of Hooks, and the names. The first answer counts, and a silence    *)
(* that lasts too long is an answer as well.                                 *)
(***************************************************************************)
CONSTANT Loads  \* what loads

VARIABLES
    status,  \* for each load: "idle", "pending", "found", "failed"
    open     \* the loads whose answer can still come

vars == <<status, open>>

Init ==
    /\ status = [load \in Loads |-> "idle"]
    /\ open = {}

Show(load) ==
    /\ status[load] = "idle"
    /\ status' = [status EXCEPT ![load] = "pending"]
    /\ open' = open \cup {load}

Answer(load, isFound) ==
    /\ load \in open
    /\ open' = open \ {load}
    /\ status' = [status EXCEPT ![load] =
                    IF @ = "pending" THEN (IF isFound THEN "found" ELSE "failed") ELSE @]

GiveUp(load) ==
    /\ status[load] = "pending"
    /\ status' = [status EXCEPT ![load] = "failed"]
    /\ UNCHANGED open

Next ==
    \E load \in Loads :
        Show(load) \/ GiveUp(load) \/ (\E isFound \in BOOLEAN : Answer(load, isFound))

Spec == Init /\ [][Next]_vars

(* The browser fires the timers. *)
FairSpec == Spec /\ \A load \in Loads : WF_vars(GiveUp(load))
-----------------------------------------------------------------------------
TypeOK ==
    /\ status \in [Loads -> {"idle", "pending", "found", "failed"}]
    /\ open \in SUBSET Loads

(* Something that loads can still get its answer. *)
Waits == \A load \in Loads : status[load] = "pending" => load \in open

(* What the user sees stays. *)
Stable ==
    [][\A load \in Loads : status[load] \in {"found", "failed"} => status'[load] = status[load]]_vars

Pending(load) == status[load] = "pending"

(* No spinner stays for ever. *)
Ends == \A load \in Loads : Pending(load) ~> ~Pending(load)
=============================================================================
