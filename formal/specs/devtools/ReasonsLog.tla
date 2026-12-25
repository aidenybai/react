----------------------------- MODULE ReasonsLog -----------------------------
(***************************************************************************)
(* What the Profiler tells about the reasons of each render. A component   *)
(* uses some inputs, such as a prop, a context or a Hook. A commit gives   *)
(* some of the inputs another value, and renders the components that use   *)
(* them. While the user records, each commit is logged with the inputs of  *)
(* each component that differ from the commit before, and the profile is   *)
(* that log. So an input that no commit of a profile lists has the value   *)
(* that it had when the recording began, and what a commit lists differed. *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS
    Inputs,       \* what a render can depend on
    Values,       \* what an input can be
    AppUses,      \* the inputs of each component
    CounterUses,
    BoxUses

VARIABLES
    now,      \* the value of each input in the last commit
    began,    \* the value of each input when the recording began
    phase,    \* "before" the recording, "during" and "after" it
    log,      \* for each commit of the recording: what changed for each component
    profile   \* what the user sees in the end

vars == <<now, began, phase, log, profile>>

Components == {"App", "Counter", "Box"}
Uses == [App |-> AppUses, Counter |-> CounterUses, Box |-> BoxUses]
Reasons(old, new) == [c \in Components |-> {i \in Uses[c] : old[i] # new[i]}]

Init ==
    /\ now \in [Inputs -> Values]
    /\ began = now
    /\ phase = "before"
    /\ log = <<>>
    /\ profile = <<>>

Start ==
    /\ phase = "before"
    /\ phase' = "during"
    /\ UNCHANGED <<now, began, log, profile>>

Commit(new) ==
    /\ phase \in {"before", "during"}
    /\ new # now
    /\ now' = new
    /\ began' = IF phase = "before" THEN new ELSE began
    /\ log' = IF phase = "before" THEN log ELSE Append(log, Reasons(now, new))
    /\ UNCHANGED <<phase, profile>>

Stop ==
    /\ phase = "during"
    /\ phase' = "after"
    /\ profile' = log
    /\ UNCHANGED <<now, began, log>>

Next == Start \/ Stop \/ \E new \in [Inputs -> Values] : Commit(new)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
Lists(entries, c, i) == \E k \in 1..Len(entries) : i \in entries[k][c]

(* An input that the profile doesn't list is as it was. *)
Complete ==
    phase = "after" =>
        \A c \in Components : \A i \in Uses[c] :
            ~Lists(profile, c, i) => now[i] = began[i]

(* Two components that use the same input agree about it in every commit. *)
Agrees ==
    \A k \in 1..Len(profile) : \A c, d \in Components : \A i \in Uses[c] \cap Uses[d] :
        i \in profile[k][c] <=> i \in profile[k][d]

-----------------------------------------------------------------------------
(* A bound for the model. *)
Short == Len(log) <= 1
=============================================================================
