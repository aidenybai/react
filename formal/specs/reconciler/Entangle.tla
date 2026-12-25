------------------------------ MODULE Entangle ------------------------------
(***************************************************************************)
(* Lanes that must commit in the same render, such as the transitions that *)
(* updated one queue.  React keeps for each lane a row of others.  The row *)
(* may list more than it needs, and may list lanes that finished.  What    *)
(* counts is that one step through the rows finds every mate.              *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Lane

VARIABLES
    pending,    \* lanes with work
    entangled,  \* lanes whose row counts
    rows,       \* the lanes that React renders together with each lane
    mates       \* the lanes that it has to: the classes of all pending entanglements

vars == <<pending, entangled, rows, mates>>

Init ==
    /\ pending = {}
    /\ entangled = {}
    /\ rows = [lane \in Lane |-> {}]
    /\ mates = [lane \in Lane |-> {}]

Update(lane) ==
    /\ pending' = pending \cup {lane}
    /\ UNCHANGED <<entangled, rows, mates>>

(* What a render of `lanes` takes. *)
Together(lanes) == lanes \cup UNION {rows[lane] : lane \in lanes \cap entangled}

Entangle(lanes) ==
    LET known  == lanes \cup UNION {rows[lane] \cap pending : lane \in lanes}
        merged == lanes \cup UNION {mates[lane] : lane \in lanes}
    IN  /\ lanes \subseteq pending
        /\ entangled' = entangled \cup known
        /\ rows' = [lane \in Lane |->
                       IF lane \in known \/ (lane \in entangled /\ rows[lane] \cap known # {})
                       THEN rows[lane] \cup known
                       ELSE rows[lane]]
        /\ mates' = [lane \in Lane |-> IF lane \in merged THEN merged ELSE mates[lane]]
        /\ UNCHANGED pending

(* Rows of other lanes keep the finished ones. *)
Finish(lanes) ==
    /\ pending' = pending \ lanes
    /\ entangled' = entangled \ lanes
    /\ rows' = [lane \in Lane |-> IF lane \in lanes THEN {} ELSE rows[lane]]
    /\ mates' = [lane \in Lane |-> IF lane \in lanes THEN {} ELSE mates[lane] \ lanes]

Next ==
    \/ \E lane \in Lane : Update(lane)
    \/ \E lanes \in SUBSET pending : Entangle(lanes) \/ Finish(lanes)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ pending \in SUBSET Lane
    /\ entangled \in SUBSET pending
    /\ rows \in [Lane -> SUBSET Lane]
    /\ mates \in [Lane -> SUBSET pending]

(* The mates are classes: all members of one have the same mates. *)
AreClasses == \A a, b \in Lane : b \in mates[a] => mates[b] = mates[a] /\ a \in mates[a]

(* A render of a lane takes all its mates. *)
NoneCommitsAlone == \A a, b \in Lane : b \in mates[a] => b \in Together({a})
=============================================================================
