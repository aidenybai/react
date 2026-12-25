----------------------------- MODULE Inspection -----------------------------
(***************************************************************************)
(* The panel of the Components tab asks for the selected element again and  *)
(* again, and for a part of it when a user expands one. The backend         *)
(* remembers the last element that it sent, whether it changed since, and   *)
(* the parts that were asked for. It sends no more than it must: "nothing   *)
(* changed", one part, or everything. Questions and answers take time.      *)
(* Whatever the answer is, the panel then shows what the page had when the  *)
(* backend answered.                                                         *)
(***************************************************************************)
EXTENDS Integers, Sequences

CONSTANTS
    Names,       \* the elements
    MaxVersion,  \* how often each may change
    MaxOpen      \* how many questions and answers may be on their way

None == -1       \* not loaded
Nobody == "nobody"

VARIABLES
    versions,   \* what the page has
    recent,     \* the element that the backend sent last
    stale,      \* whether it changed since
    kept,       \* whether the backend sends the part of it with everything
    questions,  \* on their way to the backend, oldest first
    answers,    \* on their way to the panel, oldest first
    panel,      \* the element that the panel asked for last
    shown       \* what the panel has of each element, and of its part

vars == <<versions, recent, stale, kept, questions, answers, panel, shown>>

Question == [name : Names, deep : BOOLEAN, force : BOOLEAN]
Answers == [name : Names, deep : BOOLEAN, type : {"same", "part", "full"},
            version : 0..MaxVersion, kept : BOOLEAN]

Init ==
    /\ versions = [n \in Names |-> 0]
    /\ recent = Nobody
    /\ stale = FALSE
    /\ kept = FALSE
    /\ questions = <<>>
    /\ answers = <<>>
    /\ panel = Nobody
    /\ shown = [n \in Names |-> [version |-> None, deep |-> None]]

Commit(n) ==
    /\ versions[n] < MaxVersion
    /\ versions' = [versions EXCEPT ![n] = @ + 1]
    /\ stale' = (stale \/ recent = n)
    /\ UNCHANGED <<recent, kept, questions, answers, panel, shown>>

(* A user expands a part of what the panel shows, which is what it asked for last. *)
Ask(n, deep) ==
    /\ Len(questions) + Len(answers) < MaxOpen
    /\ deep => panel = n /\ shown[n].version # None
    /\ questions' = Append(questions,
                      [name |-> n, deep |-> deep, force |-> shown[n].version = None])
    /\ panel' = n
    /\ UNCHANGED <<versions, recent, stale, kept, answers, shown>>

Answer ==
    /\ questions # <<>>
    /\ LET q == Head(questions)
           isRecent == q.name = recent /\ ~q.force
           type == IF isRecent /\ ~stale THEN (IF q.deep THEN "part" ELSE "same") ELSE "full"
       IN  /\ kept' = (isRecent /\ (kept \/ q.deep))
           /\ answers' = Append(answers, [name |-> q.name, deep |-> q.deep, type |-> type,
                                          version |-> versions[q.name], kept |-> kept'])
           /\ recent' = q.name
    /\ stale' = FALSE
    /\ questions' = Tail(questions)
    /\ UNCHANGED <<versions, panel, shown>>

Merge(old, a) ==
    CASE a.type = "same" -> old
      [] a.type = "part" -> [old EXCEPT !.deep = a.version]
      [] a.type = "full" -> [version |-> a.version, deep |-> IF a.kept THEN a.version ELSE None]

Receive ==
    /\ answers # <<>>
    /\ shown' = [shown EXCEPT ![Head(answers).name] = Merge(@, Head(answers))]
    /\ answers' = Tail(answers)
    /\ UNCHANGED <<versions, recent, stale, kept, questions, panel>>

Next == (\E n \in Names : Commit(n) \/ (\E deep \in BOOLEAN : Ask(n, deep))) \/ Answer \/ Receive

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ versions \in [Names -> 0..MaxVersion]
    /\ recent \in Names \cup {Nobody}
    /\ stale \in BOOLEAN
    /\ kept \in BOOLEAN
    /\ questions \in Seq(Question)
    /\ answers \in Seq(Answers)
    /\ panel \in Names \cup {Nobody}
    /\ shown \in [Names -> [version : {None} \cup 0..MaxVersion, deep : {None} \cup 0..MaxVersion]]

(* The next answer brings the panel to what the page had, and a part that was asked for. *)
AnswersRight ==
    answers # <<>> =>
      LET a == Head(answers)
          next == Merge(shown[a.name], a)
      IN  /\ next.version = a.version
          /\ a.deep => next.deep = a.version

(* A part is as new as the element around it. *)
PartsAgree == \A n \in Names : shown[n].deep \in {None, shown[n].version}
=============================================================================
