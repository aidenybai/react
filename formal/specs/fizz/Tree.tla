-------------------------------- MODULE Tree --------------------------------
(* A page is a shell with a tree of Suspense boundaries in it. What a document may show in place   *)
(* of each part, for `Stream` and `Resume`. The parts are 1, the shell, up to some number.         *)
EXTENDS Naturals

Shell == 1
Data == {"waiting", "ready", "failed"}
Shown == {"none", "fallback", "content", "client"}

(* The part that each boundary is in, and 0 for the shell. It comes first, as in the source. *)
Trees(parts) ==
    {p \in [parts -> parts \cup {0}] :
        p[Shell] = 0 /\ \A b \in parts \ {Shell} : p[b] \in parts /\ p[b] < b}

(* The documents that Fizz may write for this data. *)
Fits(parts, parent, seen, known, stopped) ==
    /\ seen[Shell] \in {"none", "content"}
    /\ \A b \in parts : seen[b] = "content" => known[b] = "ready"
    /\ \A b \in parts \ {Shell} :
        /\ seen[b] = "client" => known[b] = "failed" \/ stopped
        /\ (seen[b] # "none") <=> (seen[parent[b]] = "content")

(* What is final: content, and what is left to the client. *)
Follows(parts, old, new) ==
    \A b \in parts :
        /\ old[b] = "content" => new[b] = "content"
        /\ old[b] = "client" => new[b] = "client"
=============================================================================
