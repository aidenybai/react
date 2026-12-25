----------------------------- MODULE ModuleLoad -----------------------------
(***************************************************************************)
(* The code of client modules, which comes in chunks that modules share. A    *)
(* preload asks for the chunks that nobody asked for. It is ready once all     *)
(* chunks of the module are there, at once if they are there already, and it   *)
(* fails as soon as one of them fails.                                        *)
(***************************************************************************)
CONSTANTS Module, Chunk

VARIABLES
    needs,  \* the chunks of each module
    chunk,  \* "new", "loading", "loaded" or "failed"
    load    \* the preload of each module: "none", "waiting", "ready" or "failed"

vars == <<needs, chunk, load>>

Outcome(chunks, id) ==
    IF \E part \in needs[id] : chunks[part] = "failed" THEN "failed"
    ELSE IF \A part \in needs[id] : chunks[part] = "loaded" THEN "ready"
    ELSE "waiting"

Init ==
    /\ needs \in [Module -> SUBSET Chunk]
    /\ chunk = [part \in Chunk |-> "new"]
    /\ load = [id \in Module |-> "none"]

Preload(id) ==
    /\ load[id] = "none"
    /\ chunk' = [part \in Chunk |->
                    IF part \in needs[id] /\ chunk[part] = "new" THEN "loading" ELSE chunk[part]]
    /\ load' = [load EXCEPT ![id] = Outcome(chunk', id)]
    /\ needs' = needs

Arrive(part, outcome) ==
    /\ chunk[part] = "loading"
    /\ chunk' = [chunk EXCEPT ![part] = outcome]
    /\ load' = [id \in Module |->
                    IF load[id] = "waiting" THEN Outcome(chunk', id) ELSE load[id]]
    /\ needs' = needs

Next ==
    \/ \E id \in Module : Preload(id)
    \/ \E part \in Chunk, outcome \in {"loaded", "failed"} : Arrive(part, outcome)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ needs \in [Module -> SUBSET Chunk]
    /\ chunk \in [Chunk -> {"new", "loading", "loaded", "failed"}]
    /\ load \in [Module -> {"none", "waiting", "ready", "failed"}]

(* A preload knows neither too little nor too much. *)
Exact == \A id \in Module : load[id] # "none" => load[id] = Outcome(chunk, id)

(* A preload that waits has all its chunks on the way. *)
NothingIsForgotten ==
    \A id \in Module : load[id] # "none" => \A part \in needs[id] : chunk[part] # "new"
=============================================================================
