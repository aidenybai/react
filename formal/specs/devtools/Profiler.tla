------------------------------ MODULE Profiler ------------------------------
(***************************************************************************)
(* A recording of the Profiler. The user starts and stops it in DevTools,   *)
(* the page learns of that later, and each commit in between belongs to the *)
(* recording. When the data has arrived, the user sees the tree of each of   *)
(* these commits, in order.                                                  *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS
    Pages,   \* the trees that the page can show, without the empty one
    Limit    \* how many commits there are

VARIABLES
    page,       \* the tree of the page, or "empty"
    commits,    \* how many there were
    wanted,     \* whether the user wants to record
    recording,  \* whether the page records
    waiting,    \* whether data is on its way to DevTools
    log,        \* the trees of the recorded commits
    shown       \* the trees that the Profiler shows

vars == <<page, commits, wanted, recording, waiting, log, shown>>

Init ==
    /\ page \in Pages
    /\ commits = 0
    /\ wanted = FALSE
    /\ recording = FALSE
    /\ waiting = FALSE
    /\ log = <<>>
    /\ shown = <<>>

Commit(next) ==
    /\ commits < Limit
    /\ page = "empty" => next # "empty"
    /\ page' = next
    /\ commits' = commits + 1
    /\ log' = IF recording THEN Append(log, next) ELSE log
    /\ UNCHANGED <<wanted, recording, waiting, shown>>

Start ==
    /\ ~wanted /\ ~recording /\ ~waiting
    /\ page # "empty"
    /\ wanted' = TRUE
    /\ shown' = <<>>
    /\ UNCHANGED <<page, commits, recording, waiting, log>>

(* The page gets the command. An old recording is gone. *)
Begin ==
    /\ wanted /\ ~recording
    /\ page # "empty"
    /\ recording' = TRUE
    /\ log' = <<>>
    /\ UNCHANGED <<page, commits, wanted, waiting, shown>>

Stop ==
    /\ wanted /\ recording
    /\ wanted' = FALSE
    /\ waiting' = TRUE
    /\ UNCHANGED <<page, commits, recording, log, shown>>

End ==
    /\ ~wanted /\ recording
    /\ recording' = FALSE
    /\ UNCHANGED <<page, commits, wanted, waiting, log, shown>>

Arrive ==
    /\ waiting /\ ~recording
    /\ waiting' = FALSE
    /\ shown' = log
    /\ UNCHANGED <<page, commits, wanted, recording, log>>

Next == (\E next \in Pages \cup {"empty"} : Commit(next)) \/ Start \/ Begin \/ Stop \/ End \/ Arrive

Spec == Init /\ [][Next]_vars /\ WF_vars(End) /\ WF_vars(Arrive)
-----------------------------------------------------------------------------
TypeOK ==
    /\ page \in Pages \cup {"empty"}
    /\ commits \in 0..Limit
    /\ wanted \in BOOLEAN
    /\ recording \in BOOLEAN
    /\ waiting \in BOOLEAN
    /\ log \in Seq(Pages \cup {"empty"})
    /\ shown \in Seq(Pages \cup {"empty"})

(* The recording ends at what the page shows. *)
Current == recording /\ log # <<>> => log[Len(log)] = page

(* Nobody sees a part of a recording. *)
Whole == shown # <<>> => ~wanted /\ ~recording /\ ~waiting /\ shown = log

Phases == (recording /\ ~wanted => waiting) /\ (wanted => ~waiting)

(* A recording that the user stopped gets to the screen. *)
Arrives == waiting ~> ~waiting
=============================================================================
