------------------------------- MODULE Kinds -------------------------------
(***************************************************************************)
(* What the compiler knows about a value: whether render may still change  *)
(* it. `kinds` and `sites` are `InferenceState` of                         *)
(* InferMutationAliasingEffects.ts: a kind for each place that makes a     *)
(* value, and the places that the value of a variable may come from. Next  *)
(* to it a run goes on: `holds` has the object of each variable, by the    *)
(* place that made it, and `frozen` the objects that render may no longer  *)
(* change.                                                                 *)
(*                                                                         *)
(* A frozen object is never held to be one that may change. The other way  *)
(* round only holds until branches meet: then the compiler may take an     *)
(* object that may still change for a frozen one, and it drops the change. *)
(* These are repros/bugs/compiler-maybe-shared-array.ts, compiler-maybe-   *)
(* shared-inside.ts and compiler-shown-other-array.ts.                     *)
(*                                                                         *)
(* In a loop a place makes many objects. Here it makes the next one when   *)
(* no other variable has the last one anymore.                             *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Var,
    Site,
    HasFewKinds  \* leaves out two kinds that behave as others, for the model

Kind == {"primitive", "global", "mutable", "context", "frozen", "maybefrozen"}
NoObject == 0
ASSUME SiteType == NoObject \notin Site
(* The kinds that a place can make. *)
Made == IF HasFewKinds THEN {"primitive", "mutable", "frozen"} ELSE Kind \ {"maybefrozen"}

VARIABLES
    kinds, sites,
    savedKinds, savedSites,  \* what the compiler knew at the start of a branch
    holds, frozen,
    isJoined,  \* whether branches met
    told       \* the last change: <<of a frozen object, for sure, what the compiler says>>

known == <<kinds, sites>>
saved == <<savedKinds, savedSites>>
run == <<holds, frozen>>
vars == <<known, saved, run, isJoined, told>>

Unknown == "none"
MayChange == {"mutable", "context"}
MayBeFrozen == {"frozen", "maybefrozen"}
Answer == {"none", "mutate", "mutate-frozen", "mutate-global"}

(* `mergeValueKinds` *)
Merge(a, b) ==
    IF a = b THEN a
    ELSE IF "maybefrozen" \in {a, b} THEN "maybefrozen"
    ELSE IF "frozen" \in {a, b}
        THEN IF {a, b} \cap MayChange # {} THEN "maybefrozen" ELSE "frozen"
    ELSE IF "context" \in {a, b} THEN "context"
    ELSE IF "mutable" \in {a, b} THEN "mutable"
    ELSE "global"

(* The same for a set, in whatever order. *)
MergeAll(K) ==
    IF "maybefrozen" \in K THEN "maybefrozen"
    ELSE IF "frozen" \in K
        THEN IF K \cap MayChange # {} THEN "maybefrozen" ELSE "frozen"
    ELSE IF "context" \in K THEN "context"
    ELSE IF "mutable" \in K THEN "mutable"
    ELSE IF "global" \in K THEN "global"
    ELSE "primitive"

KindOf(v) == MergeAll({kinds[s] : s \in sites[v]})
IsKnown(v) == sites[v] # {}
(* Nothing but `v` has what `s` made before. *)
IsFree(s, v) == \A w \in Var \ {v} : s \notin sites[w] /\ holds[w] # s

Init ==
    /\ kinds = [s \in Site |-> Unknown]
    /\ sites = [v \in Var |-> {}]
    /\ savedKinds = kinds /\ savedSites = sites
    /\ holds = [v \in Var |-> NoObject]
    /\ frozen = {}
    /\ isJoined = FALSE
    /\ told = <<FALSE, FALSE, "none">>

(* A primitive isn't an object, and the compiler doesn't look at what is global. *)
Create(v, s, kind) ==
    /\ IsFree(s, v)
    /\ kinds' = [kinds EXCEPT ![s] = kind]
    /\ sites' = [sites EXCEPT ![v] = {s}]
    /\ holds' = [holds EXCEPT ![v] = IF kind \in {"primitive", "global"} THEN NoObject ELSE s]
    /\ frozen' = IF kind = "frozen" THEN frozen \cup {s} ELSE frozen \ {s}
    /\ UNCHANGED <<saved, isJoined, told>>

(* `v = w`. A value that can't change gets a place of its own. *)
Assign(v, w, s) ==
    /\ v # w /\ IsKnown(w)
    /\ IF KindOf(w) \in {"primitive", "global", "frozen"}
       THEN /\ IsFree(s, v)
            /\ kinds' = [kinds EXCEPT ![s] = KindOf(w)]
            /\ sites' = [sites EXCEPT ![v] = {s}]
       ELSE /\ kinds' = kinds
            /\ sites' = [sites EXCEPT ![v] = sites[w]]
    /\ holds' = [holds EXCEPT ![v] = holds[w]]
    /\ UNCHANGED <<saved, frozen, isJoined, told>>

(* `v` is what it was or `w`, as in the binding of a `catch`. *)
MaybeAssign(v, w, isTaken) ==
    /\ v # w /\ IsKnown(v) /\ IsKnown(w)
    /\ sites' = [sites EXCEPT ![v] = @ \cup sites[w]]
    /\ holds' = IF isTaken THEN [holds EXCEPT ![v] = holds[w]] ELSE holds
    /\ isJoined' = TRUE
    /\ UNCHANGED <<kinds, saved, frozen, told>>

(* `v` is shown, or goes to a hook. *)
Freeze(v) ==
    /\ IsKnown(v)
    /\ kinds' = IF KindOf(v) \in {"primitive", "global", "frozen"} THEN kinds
                ELSE [s \in Site |-> IF s \in sites[v] THEN "frozen" ELSE kinds[s]]
    /\ frozen' = IF holds[v] = NoObject THEN frozen ELSE frozen \cup {holds[v]}
    /\ UNCHANGED <<sites, saved, holds, isJoined, told>>

(* `isSure` is for `v.a = 1`, and not for `f(v)`. *)
Answers(kind, isSure) ==
    IF kind \in MayChange THEN "mutate"
    ELSE IF ~isSure \/ kind = "primitive" THEN "none"
    ELSE IF kind = "global" THEN "mutate-global"
    ELSE "mutate-frozen"

Change(v, isSure) ==
    /\ IsKnown(v)
    /\ told' = <<holds[v] # NoObject /\ holds[v] \in frozen, isSure, Answers(KindOf(v), isSure)>>
    /\ UNCHANGED <<known, saved, run, isJoined>>

Save ==
    /\ savedKinds' = kinds /\ savedSites' = sites
    /\ UNCHANGED <<known, run, isJoined, told>>

MergeKnown(a, b) == IF a = Unknown THEN b ELSE IF b = Unknown THEN a ELSE Merge(a, b)

(* The branch meets a way around it. *)
Join ==
    /\ kinds' = [s \in Site |-> MergeKnown(kinds[s], savedKinds[s])]
    /\ sites' = [v \in Var |-> sites[v] \cup savedSites[v]]
    /\ isJoined' = TRUE
    /\ UNCHANGED <<saved, run, told>>

Next ==
    \/ \E v \in Var, s \in Site, kind \in Made : Create(v, s, kind)
    \/ \E v, w \in Var, s \in Site : Assign(v, w, s)
    \/ \E v, w \in Var, isTaken \in BOOLEAN : MaybeAssign(v, w, isTaken)
    \/ \E v \in Var : Freeze(v)
    \/ \E v \in Var, isSure \in BOOLEAN : Change(v, isSure)
    \/ Save
    \/ Join

Spec == Init /\ [][Next]_vars

----------------------------------------------------------------------------

TypeOK ==
    /\ kinds \in [Site -> Kind \cup {Unknown}]
    /\ sites \in [Var -> SUBSET Site]
    /\ savedKinds \in [Site -> Kind \cup {Unknown}]
    /\ savedSites \in [Var -> SUBSET Site]
    /\ holds \in [Var -> Site \cup {NoObject}]
    /\ frozen \in SUBSET Site
    /\ isJoined \in BOOLEAN
    /\ told \in BOOLEAN \X BOOLEAN \X Answer

(* The compiler reports each change of a frozen object that is one for sure. *)
ReportsEachError == told[1] /\ told[2] => told[3] = "mutate-frozen"
(* It never writes down that a frozen object changes. *)
KeepsFrozen == told[1] => told[3] # "mutate"
(* What the compiler holds to be able to change may, and an object is one that it looks at. *)
KnowsFrozen ==
    \A v \in Var : holds[v] # NoObject =>
        /\ KindOf(v) \notin {"primitive", "global"}
        /\ holds[v] \in frozen => KindOf(v) \in MayBeFrozen
(* Before branches meet it sees each change of an object that may change. *)
SeesEachChange ==
    ~isJoined => \A v \in Var :
        holds[v] # NoObject /\ holds[v] \notin frozen => KindOf(v) \in MayChange
=============================================================================
