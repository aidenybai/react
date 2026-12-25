------------------------------- MODULE Styled -------------------------------
(***************************************************************************)
(* Boundaries of a streamed document that need stylesheets, in the browser.  *)
(* The instruction for a boundary puts the sheets that are missing in the    *)
(* document. The boundary then waits for each of its sheets that still       *)
(* loads. If one of these fails, the boundary is left to the client. React   *)
(* may hydrate around a boundary meanwhile, or delete it.                   *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS Boundaries, Sheets  \* how many there are of each

VARIABLES
    needs,     \* the sheets of each boundary
    sheet,     \* what became of each sheet
    received,  \* the boundaries whose instruction ran
    waits,     \* the sheets that each boundary waits for or waited for
    view,      \* what each boundary shows
    hydrated,  \* the boundaries that left React a function to call
    told,      \* how often React was called for each boundary
    removed    \* the boundaries that React deleted

vars == <<needs, sheet, received, waits, view, hydrated, told, removed>>

Boundary == 1..Boundaries
Sheet == 1..Sheets
Results == {"loaded", "failed"}
States == {"missing", "loading"} \cup Results
Views == {"fallback", "content", "client"}

Init ==
    /\ needs \in [Boundary -> SUBSET Sheet]
    /\ sheet = [s \in Sheet |-> "missing"]
    /\ received = {}
    /\ waits = [b \in Boundary |-> {}]
    /\ view = [b \in Boundary |-> "fallback"]
    /\ hydrated = {}
    /\ told = [b \in Boundary |-> 0]
    /\ removed = {}

Receive(b) ==
    /\ b \notin received
    /\ received' = received \cup {b}
    /\ sheet' = [s \in Sheet |->
                    IF s \in needs[b] /\ sheet[s] = "missing" THEN "loading" ELSE sheet[s]]
    /\ waits' = [waits EXCEPT ![b] = {s \in needs[b] : sheet[s] \notin Results}]
    /\ UNCHANGED <<hydrated, removed>>

Settle(s, result) ==
    /\ sheet[s] = "loading"
    /\ sheet' = [sheet EXCEPT ![s] = result]
    /\ UNCHANGED <<received, waits, hydrated, removed>>

Hydrate(b) ==
    /\ b \notin removed /\ view[b] = "fallback"
    /\ hydrated' = hydrated \cup {b}
    /\ UNCHANGED <<sheet, received, waits, removed>>

Remove(b) ==
    /\ removed' = removed \cup {b}
    /\ UNCHANGED <<sheet, received, waits, hydrated>>

Wait == UNCHANGED <<sheet, received, waits, hydrated, removed>>

(* A boundary shows its content, or goes to the client, if nothing holds it back. It may take a while. *)
React(b) ==
    /\ \/ view'[b] = view[b]
       \/ /\ view[b] = "fallback" /\ b \in received' /\ b \notin removed'
          /\ \/ view'[b] = "content" /\ \A s \in waits'[b] : sheet'[s] = "loaded"
             \/ view'[b] = "client" /\ \E s \in waits'[b] : sheet'[s] = "failed"
    /\ \/ told'[b] = told[b]
       \/ told[b] = 0 /\ told'[b] = 1 /\ b \in hydrated' /\ view'[b] # "fallback" /\ b \notin removed'

Next ==
    /\ needs' = needs
    /\ \/ \E b \in Boundary : Receive(b) \/ Hydrate(b) \/ Remove(b)
       \/ \E s \in Sheet, result \in Results : Settle(s, result)
       \/ Wait
    /\ view' \in [Boundary -> Views]
    /\ told' \in [Boundary -> {0, 1}]
    /\ \A b \in Boundary : React(b)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ needs \in [Boundary -> SUBSET Sheet]
    /\ sheet \in [Sheet -> States]
    /\ received \in SUBSET Boundary
    /\ waits \in [Boundary -> SUBSET Sheet]
    /\ view \in [Boundary -> Views]
    /\ hydrated \in SUBSET Boundary
    /\ told \in [Boundary -> {0, 1}]
    /\ removed \in SUBSET Boundary

(* The document has each sheet of a boundary that came. *)
InsertsTheSheets == \A b \in received : \A s \in needs[b] : sheet[s] # "missing"

(* No content shows while a sheet that it needs is on its way. *)
NeverShowsUnstyled ==
    \A b \in Boundary : view[b] = "content" =>
        b \in received /\ \A s \in needs[b] : sheet[s] \in Results

(* A sheet that failed while the boundary waited is why it is left to the client, and always is. *)
FailsAsItShould ==
    \A b \in Boundary :
        /\ view[b] = "client" => \E s \in waits[b] : sheet[s] = "failed"
        /\ view[b] = "content" => \A s \in waits[b] : sheet[s] = "loaded"

TellsReact == \A b \in Boundary : told[b] = 1 => b \in hydrated /\ view[b] # "fallback"

(* What a boundary shows is final, and nothing happens to one that is gone. *)
IsFinal ==
    [][\A b \in Boundary : view[b] # "fallback" \/ b \in removed => view'[b] = view[b]]_vars
=============================================================================
