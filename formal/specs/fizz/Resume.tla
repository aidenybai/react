------------------------------- MODULE Resume -------------------------------
(***************************************************************************)
(* A page that is rendered in turns: prerenders, each of which gives a       *)
(* prelude, and a request that goes on from the last one. A signal may stop   *)
(* each of them. What a prerender leaves is postponed and not left to the    *)
(* client, for the next one or the request to write.                        *)
(***************************************************************************)
EXTENDS Tree

CONSTANT Count  \* how many parts there are. The first is the shell, the others are boundaries

VARIABLES
    parent,   \* the part that each boundary is in
    data,     \* what each part waits for
    stage,    \* "prerender", "prelude" or "request"
    aborted,  \* whether a signal stopped the render that runs
    broken,   \* whether the shell failed, so that there is no page
    shown,    \* what the document shows in place of each part
    ended     \* whether the document is whole

vars == <<parent, data, stage, aborted, broken, shown, ended>>

Part == 1..Count
Boundary == Part \ {Shell}
Stages == {"prerender", "prelude", "request"}

Init ==
    /\ parent \in Trees(Part)
    /\ data \in [Part -> {"waiting", "ready"}]
    /\ stage = "prerender"
    /\ aborted = FALSE
    /\ broken = FALSE
    /\ shown = [b \in Part |-> "none"]
    /\ ended = FALSE

Whole(seen) == seen[Shell] = "content" /\ \A b \in Boundary : seen[b] # "fallback"

(* What happens to a render that runs. *)
Settle ==
    /\ \E b \in Part, result \in {"ready", "failed"} :
        data[b] = "waiting" /\ data' = [data EXCEPT ![b] = result]
    /\ aborted' = aborted
Abort == aborted' = TRUE /\ data' = data
Wait == UNCHANGED <<data, aborted>>

(* The shell breaks if it fails, or if a request stops before it is there. A prerender is resumed. *)
MayBreak ==
    /\ shown[Shell] = "none"
    /\ data'[Shell] = "failed" \/ (stage = "request" /\ aborted')

(* The request writes. A prerender keeps what it has until it is done. *)
Write ==
    /\ stage = "request" /\ ~broken' /\ ~ended
    /\ shown' \in [Part -> Shown]
    /\ Fits(Part, parent, shown', data', aborted')
    /\ Follows(Part, shown, shown')
    /\ ended' \in BOOLEAN
    /\ ended' => Whole(shown')

Run ==
    /\ stage # "prelude"
    /\ Settle \/ Abort \/ Wait
    /\ broken' \in BOOLEAN
    /\ broken => broken'
    /\ broken' => broken \/ MayBreak
    /\ Write \/ UNCHANGED <<shown, ended>>
    /\ UNCHANGED stage

(* The prerender is done, or stopped. An abort is no reason to leave a part to the client. *)
Take ==
    /\ stage = "prerender" /\ ~broken
    /\ stage' = "prelude"
    /\ shown' \in [Part -> Shown]
    /\ Fits(Part, parent, shown', data, FALSE)
    /\ Follows(Part, shown, shown')
    /\ ended' = Whole(shown')
    /\ UNCHANGED <<data, aborted, broken>>

(* Another prerender or the request goes on, if something is left. It may find a shell that failed. *)
GoOn ==
    /\ stage = "prelude" /\ ~ended
    /\ stage' \in {"prerender", "request"}
    /\ aborted' = FALSE
    /\ broken' \in BOOLEAN
    /\ broken => broken'
    /\ broken' => broken \/ (shown[Shell] = "none" /\ data[Shell] = "failed")
    /\ UNCHANGED <<data, shown, ended>>

Next == parent' = parent /\ (Run \/ Take \/ GoOn)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ parent \in Trees(Part)
    /\ data \in [Part -> Data]
    /\ stage \in Stages
    /\ aborted \in BOOLEAN
    /\ broken \in BOOLEAN
    /\ shown \in [Part -> Shown]
    /\ ended \in BOOLEAN

ShellComesFirst == \A b \in Part : shown[b] # "none" => shown[Shell] = "content"

ParentComesFirst == \A b \in Boundary : shown[b] # "none" => shown[parent[b]] = "content"

ShowsWhatIsReady == \A b \in Part : shown[b] = "content" => data[b] = "ready"

(* Only an error, or a request that stops, leaves a part to the client. *)
HasAReason ==
    \A b \in Part : shown[b] = "client" => data[b] = "failed" \/ (stage = "request" /\ aborted)

(* A page that broke shows nothing of what comes after the shell. *)
BreaksWhole ==
    broken =>
        /\ \A b \in Part : shown[b] = "none"
        /\ ~ended
        /\ data[Shell] = "failed" \/ (stage = "request" /\ aborted)

EndsWhole == ended => Whole(shown)

(* What a prelude leaves out is there for the next render: only a whole page has no fallback. *)
LeavesTheRest ==
    stage = "prelude" /\ ~ended => \E b \in Part : shown[b] = "fallback" \/ shown[Shell] = "none"

(* However often it stopped, without an error the page is whole in the end. *)
EndsWithAll ==
    ended /\ ~(stage = "request" /\ aborted) /\ (\A b \in Part : data[b] # "failed") =>
        \A b \in Part : shown[b] = "content"

NeverTakesBack == [][Follows(Part, shown, shown') /\ (ended => shown' = shown /\ ended')]_vars
=============================================================================
