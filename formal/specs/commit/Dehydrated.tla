----------------------------- MODULE Dehydrated -----------------------------
(***************************************************************************)
(* Boundaries of server HTML that React has not hydrated yet.  Boundary    *)
(* b + 1 is inside boundary b.  The server still streams some of them, and *)
(* shows a fallback until it completes or fails.  Updates that reach the   *)
(* boundaries can come at any time.  React hydrates a complete boundary    *)
(* before it applies an update, and renders the others on the client.      *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Count,  \* how many boundaries there are
    Limit   \* how many updates there are; the server rendered version 0

Boundaries == 1..Count
Versions == 0..Limit

VARIABLES
    server,  \* "pending", "done" or "failed" for each boundary
    client,  \* "dehydrated", "hydrated" or "client" (made by React) for each boundary
    wanted,  \* the version of the last update
    applied, \* the version on the screen, where React has hydrated
    late     \* the boundaries that an update found without their HTML

vars == <<server, client, wanted, applied, late>>

IsDehydrated(b) == client[b] = "dehydrated"
IsReached(b) == \A c \in Boundaries : c < b => ~IsDehydrated(c)
CanHydrate(b) == IsDehydrated(b) /\ IsReached(b) /\ server[b] = "done"

Init ==
    /\ server = [b \in Boundaries |-> "pending"]
    /\ client = [b \in Boundaries |-> "dehydrated"]
    /\ wanted = 0
    /\ applied = 0
    /\ late = {}

Finish(b) ==
    /\ server[b] = "pending"
    /\ IsDehydrated(b)
    /\ server' \in {[server EXCEPT ![b] = "done"], [server EXCEPT ![b] = "failed"]}
    /\ UNCHANGED <<client, wanted, applied, late>>

Update ==
    /\ wanted < Limit
    /\ wanted' = wanted + 1
    /\ late' = late \cup {b \in Boundaries : IsDehydrated(b) /\ server[b] # "done"}
    /\ UNCHANGED <<server, client, applied>>

Hydrate(b) ==
    /\ CanHydrate(b)
    /\ client' = [client EXCEPT ![b] = "hydrated"]
    /\ UNCHANGED <<server, wanted, applied, late>>

(* React renders a failed boundary, with all that is in it, on the client. *)
Recover(b) ==
    /\ IsDehydrated(b) /\ IsReached(b)
    /\ server[b] = "failed"
    /\ client' = [c \in Boundaries |-> IF c >= b THEN "client" ELSE client[c]]
    /\ UNCHANGED <<server, wanted, applied, late>>

(***************************************************************************)
(* An urgent update can come before an earlier or a later one.  React      *)
(* tries once to hydrate a boundary for its update.  When the HTML wasn't  *)
(* there yet, it can go on without it, even if the HTML has come since.    *)
(***************************************************************************)
Apply ==
    /\ \A b \in Boundaries : CanHydrate(b) => b \in late
    /\ applied' \in (applied + 1)..wanted
    /\ client' = [b \in Boundaries |-> IF IsDehydrated(b) THEN "client" ELSE client[b]]
    /\ UNCHANGED <<server, wanted, late>>

React == Apply \/ \E b \in Boundaries : Hydrate(b) \/ Recover(b)
Next == React \/ Update \/ \E b \in Boundaries : Finish(b)

Spec == Init /\ [][Next]_vars
FairSpec == Spec /\ WF_vars(React) /\ WF_vars(\E b \in Boundaries : Finish(b))
-----------------------------------------------------------------------------
TypeOK ==
    /\ server \in [Boundaries -> {"pending", "done", "failed"}]
    /\ client \in [Boundaries -> {"dehydrated", "hydrated", "client"}]
    /\ wanted \in Versions
    /\ applied \in 0..wanted
    /\ late \in SUBSET Boundaries

(* The screen never mixes the server's version with a later one. *)
NoMix == \A b \in Boundaries : IsDehydrated(b) => applied = 0

(* React hydrates from the outside in. *)
OutsideIn == \A b, c \in Boundaries : b < c /\ IsDehydrated(b) => IsDehydrated(c)

(* Only complete HTML is hydrated. *)
HydratesDone == \A b \in Boundaries : client[b] = "hydrated" => server[b] = "done"

(* A boundary hydrates at most once, and never goes back. *)
Once == [][\A b \in Boundaries : ~IsDehydrated(b) => client'[b] = client[b]]_vars

EndsHydrated == <>[](\A b \in Boundaries : ~IsDehydrated(b))
EndsUpToDate == <>[](applied = wanted)
=============================================================================
