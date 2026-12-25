------------------------------ MODULE Aliasing ------------------------------
(***************************************************************************)
(* How the compiler finds the variables that a change of a value is seen   *)
(* through. A function runs on a heap: `holds` has the object of each      *)
(* variable and `parts` the objects in each object. The compiler only has  *)
(* the edges between variables, `alias`, `capture` and `part`, from the    *)
(* effects in MUTABILITY_ALIASING_MODEL.md. A mutation starts a search     *)
(* along the edges, and the range of each variable that it sees has to     *)
(* cover the mutation: without that, a memo block keeps a value that       *)
(* changes outside of it.                                                  *)
(*                                                                         *)
(* The search of the compiler marks a variable as seen, whatever way it    *)
(* came. Here it marks <<variable, isBack, isDeep>>. The difference is     *)
(* repros/bugs/compiler-nested-branch-alias.ts and compiler-part-or-whole  *)
(* .ts. The compiler has all edges of the function that stand before the   *)
(* mutation, and here the search has the ones that ran before it. In a     *)
(* loop these aren't the same: compiler-loop-later-alias.ts.               *)
(***************************************************************************)
EXTENDS Naturals, FiniteSets

CONSTANTS
    Var,
    Phi,  \* the variables that stand for one of others, where branches meet
    Obj

ASSUME PhiType == Phi \subseteq Var

VARIABLES
    has,      \* the variables with a value
    holds,
    made,     \* the objects that exist
    origin,   \* the variable that an object was made for
    parts,
    alias, capture, part,  \* <<from, into>>
    isSearching,
    start, isDeep,  \* the mutation: of a value alone, or of all that is in it
    seen

heap == <<has, holds, made, origin, parts, alias, capture, part>>
search == <<isSearching, start, isDeep, seen>>
vars == <<heap, search>>

All == Var \X BOOLEAN \X BOOLEAN

(* What the search sees from `e`. It goes back to every operand of a phi only when it came back to  *)
(* the phi: a change of one operand doesn't change the others.                                      *)
Follows(e, f) ==
    \/ /\ <<e[1], f[1]>> \in alias \cup capture \cup part
       /\ ~f[2] /\ f[3] = e[3]
    \/ <<f[1], e[1]>> \in alias /\ e[2] /\ f[2] /\ f[3] = e[3]
    \/ <<f[1], e[1]>> \in part /\ f[2] /\ f[3]
    \/ <<f[1], e[1]>> \in capture /\ e[3] /\ f[2] /\ f[3]
    \/ /\ f[1] = e[1]
       /\ f[2] => e[2] \/ e[1] \notin Phi
       /\ f[3] => e[3]

IsClosed(S) == \A e \in S : \A f \in All : Follows(e, f) => f \in S

Init ==
    /\ has = {}
    /\ holds \in [Var -> Obj] /\ \A v, w \in Var : holds[v] = holds[w]
    /\ made = {}
    /\ origin \in [Obj -> Var] /\ \A o, p \in Obj : origin[o] = origin[p]
    /\ parts = [o \in Obj |-> {}]
    /\ alias = {} /\ capture = {} /\ part = {}
    /\ isSearching = FALSE
    /\ start \in Var
    /\ isDeep = FALSE
    /\ seen = {}

Hold(v, o) == has' = has \cup {v} /\ holds' = [holds EXCEPT ![v] = o]
Make(v, o) == o \notin made /\ made' = made \cup {o} /\ origin' = [origin EXCEPT ![o] = v]

(* v = {} *)
Create(v, o) ==
    /\ v \notin Phi /\ Hold(v, o) /\ Make(v, o)
    /\ UNCHANGED <<parts, alias, capture, part>>

(* v = x *)
Assign(x, v) ==
    /\ x \in has /\ v \notin Phi /\ Hold(v, holds[x])
    /\ alias' = alias \cup {<<x, v>>}
    /\ UNCHANGED <<made, origin, parts, capture, part>>

(* Branches that leave the value in one of `xs` meet, and it came from `x`. *)
Meet(xs, x, v) ==
    /\ x \in xs \cap has /\ v \in Phi /\ Hold(v, holds[x])
    /\ alias' = alias \cup {<<y, v>> : y \in xs}
    /\ UNCHANGED <<made, origin, parts, capture, part>>

(* y.push(x). The compiler loads `y` into a variable of its own first, so it isn't a phi. *)
Capture(x, y) ==
    /\ x \in has /\ y \in has /\ y \notin Phi
    /\ parts' = [parts EXCEPT ![holds[y]] = @ \cup {holds[x]}]
    /\ capture' = capture \cup {<<x, y>>}
    /\ UNCHANGED <<has, holds, made, origin, alias, part>>

(* v = x[0], where x has an object that a variable had before *)
Read(x, v, o) ==
    /\ x \in has /\ v \notin Phi /\ o \in parts[holds[x]] /\ Hold(v, o)
    /\ part' = part \cup {<<x, v>>}
    /\ UNCHANGED <<made, origin, parts, alias, capture>>

(* v = x.own, where x had the object since it was made *)
ReadOwn(x, v, o) ==
    /\ x \in has /\ v \notin Phi /\ Hold(v, o) /\ Make(v, o)
    /\ parts' = [parts EXCEPT ![holds[x]] = @ \cup {o}]
    /\ part' = part \cup {<<x, v>>}
    /\ UNCHANGED <<alias, capture>>

Run ==
    /\ ~isSearching
    /\ \/ \E v \in Var, o \in Obj : Create(v, o)
       \/ \E x, v \in Var : Assign(x, v)
       \/ \E v \in Var, xs \in SUBSET Var : \E x \in xs : Meet(xs, x, v)
       \/ \E x, y \in Var : Capture(x, y)
       \/ \E x, v \in Var, o \in Obj : Read(x, v, o) \/ ReadOwn(x, v, o)
    /\ UNCHANGED search

Mutate ==
    /\ ~isSearching
    /\ isSearching' = TRUE
    /\ start' \in has
    /\ isDeep' \in BOOLEAN
    /\ seen' = {<<start', TRUE, isDeep'>>}
    /\ UNCHANGED heap

(* The compiler takes one at a time. The order makes no difference to what it has seen at the end. *)
Visit ==
    /\ isSearching /\ ~IsClosed(seen)
    /\ seen' = seen \cup {f \in All : \E e \in seen : Follows(e, f)}
    /\ UNCHANGED <<heap, isSearching, start, isDeep>>

End ==
    /\ isSearching /\ IsClosed(seen)
    /\ isSearching' = FALSE
    /\ seen' = {}
    /\ UNCHANGED <<heap, start, isDeep>>

Next == Run \/ Mutate \/ Visit \/ End

Spec == Init /\ [][Next]_vars /\ WF_vars(Visit) /\ WF_vars(End)
-----------------------------------------------------------------------------
TypeOK ==
    /\ has \subseteq Var /\ holds \in [Var -> Obj]
    /\ made \subseteq Obj /\ origin \in [Obj -> Var] /\ parts \in [Obj -> SUBSET Obj]
    /\ alias \subseteq Var \X Var /\ capture \subseteq Var \X Var /\ part \subseteq Var \X Var
    /\ isSearching \in BOOLEAN /\ start \in Var /\ isDeep \in BOOLEAN /\ seen \subseteq All

IsWhole(R) == \A o \in R : parts[o] \subseteq R
(* The objects in an object, and in those, with itself. *)
Inside(o) == {p \in Obj : \A R \in SUBSET Obj : o \in R /\ IsWhole(R) => p \in R}

Changed == IF isDeep THEN Inside(holds[start]) ELSE {holds[start]}

(* A search that is over has seen each variable whose object the mutation changes. *)
SeesTheChange ==
    isSearching /\ IsClosed(seen) =>
        \A v \in has : holds[v] \in Changed => \E e \in seen : e[1] = v

EndsTheSearch == isSearching ~> ~isSearching

(* For Aliasing.cfg. *)
Bound == Cardinality(alias) + Cardinality(capture) + Cardinality(part) <= 2
=============================================================================
