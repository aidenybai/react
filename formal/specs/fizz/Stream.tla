------------------------------- MODULE Stream -------------------------------
(***************************************************************************)
(* A streamed render of a tree of Suspense boundaries, as a reader of the   *)
(* document sees it. The data of each part settles in any order. The shell   *)
(* comes first. A boundary shows its fallback until its content is there,    *)
(* shows its content once, and only inside of a parent that shows its own.   *)
(* A boundary that fails, or that an abort finds without its data, is left   *)
(* to the client. When the stream ends, nothing waits.                      *)
(***************************************************************************)
EXTENDS Tree

CONSTANT Count  \* how many parts there are. The first is the shell, the others are boundaries

VARIABLES
    parent,   \* the part that each boundary is in, and 0 for the shell
    data,     \* what each part waits for
    aborted,  \* whether the render was aborted
    calls,    \* whether onShellReady and onAllReady were called
    shown,    \* what the document shows in place of each part
    ended     \* whether the stream has ended

vars == <<parent, data, aborted, calls, shown, ended>>

Part == 1..Count
Boundary == Part \ {Shell}
Calls == [shell : BOOLEAN, all : BOOLEAN]

Init ==
    /\ parent \in Trees(Part)
    /\ data \in [Part -> {"waiting", "ready"}]
    /\ aborted = FALSE
    /\ calls = [shell |-> FALSE, all |-> FALSE]
    /\ shown = [b \in Part |-> "none"]
    /\ ended = FALSE

Settle(b, result) ==
    /\ data[b] = "waiting"
    /\ data' = [data EXCEPT ![b] = result]
    /\ aborted' = aborted

(* An abort counts from the shell on: before that the render fails as a whole. *)
Abort ==
    /\ calls.shell
    /\ aborted' = TRUE
    /\ data' = data

Wait == UNCHANGED <<data, aborted>>

(* Fizz renders, calls back, and writes as much as the destination takes. *)
Work ==
    /\ ~ended
    /\ shown' \in [Part -> Shown]
    /\ calls' \in Calls
    /\ ended' \in BOOLEAN
    /\ Fits(Part, parent, shown', data', aborted')
    /\ Follows(Part, shown, shown')
    /\ calls.shell => calls'.shell
    /\ calls.all => calls'.all
    /\ calls'.shell => data'[Shell] = "ready"
    /\ calls'.all =>
        /\ calls'.shell
        /\ \A b \in Boundary :
            shown'[parent[b]] = "content" => data'[b] # "waiting" \/ aborted'
    /\ shown'[Shell] = "content" => calls'.shell
    /\ ended' =>
        /\ calls'.all
        /\ shown'[Shell] = "content"
        /\ \A b \in Boundary : shown'[b] # "fallback"

Rest == UNCHANGED <<calls, shown, ended>>

Next ==
    /\ parent' = parent
    /\ \/ \E b \in Boundary, result \in {"ready", "failed"} : Settle(b, result)
       \/ Settle(Shell, "ready")
       \/ Abort
       \/ Wait
    /\ Work \/ Rest

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ parent \in Trees(Part)
    /\ data \in [Part -> Data]
    /\ aborted \in BOOLEAN
    /\ calls \in Calls
    /\ shown \in [Part -> Shown]
    /\ ended \in BOOLEAN

(* Nothing is written before onShellReady, which waits for the shell only. *)
ShellComesFirst ==
    /\ calls.shell => data[Shell] = "ready"
    /\ calls.all => calls.shell
    /\ \A b \in Part : shown[b] # "none" => calls.shell /\ shown[Shell] = "content"

ParentComesFirst ==
    \A b \in Boundary : shown[b] # "none" => shown[parent[b]] = "content"

ShowsWhatIsReady == \A b \in Part : shown[b] = "content" => data[b] = "ready"

(* A part is left to the client only for a reason. *)
HasAReason == \A b \in Part : shown[b] = "client" => data[b] = "failed" \/ aborted

EndsWhole == ended => calls.all /\ \A b \in Part : shown[b] # "fallback"

(* If nothing failed, then all of it is there in the end. *)
EndsWithAll ==
    ended /\ ~aborted /\ (\A b \in Part : data[b] # "failed") =>
        \A b \in Part : shown[b] = "content"

(* What the document shows is never taken back, and nothing comes after the end. *)
NeverTakesBack == [][Follows(Part, shown, shown') /\ (ended => shown' = shown /\ ended')]_vars
=============================================================================
