---------------------------- MODULE Dependencies ----------------------------
(***************************************************************************)
(* A memo block. The component reads some places of its props, such as     *)
(* `props.a.b`, and the block depends on other places, such as `props.a`,  *)
(* that hold what it reads. Nobody changes an object after it is made, so  *)
(* what is inside a value depends on the value only: that is `Inside`.     *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Place,
    Value,
    Reads,    \* the places that the block reads
    Depends,  \* the places that the compiled component compares
    Holder,   \* for each read, the dependency that holds it, or that is it
    Inside    \* Inside[v][p] is what p is when its holder is v

ASSUME Covered ==
    /\ Reads \subseteq Place /\ Depends \subseteq Place
    /\ Holder \in [Reads -> Depends]
    /\ Inside \in [Value -> [Place -> Value]]

VARIABLES
    props,    \* the value of each place in the last render
    compared, \* the dependencies in the memo cache
    result,   \* what the cached block read when it ran
    runs,     \* how often the block ran, which names the object that it made
    isCached

vars == <<props, compared, result, runs, isCached>>

Props == {p \in [Place -> Value] : \A r \in Reads : p[r] = Inside[p[Holder[r]]][r]}

Init ==
    /\ props \in Props
    /\ compared = [d \in Depends |-> props[d]]
    /\ result = [r \in Reads |-> props[r]]
    /\ runs = 0
    /\ isCached = FALSE

Render ==
    /\ props' \in Props
    /\ isCached' = (\A d \in Depends : props'[d] = compared[d])
    /\ IF isCached'
       THEN UNCHANGED <<compared, result, runs>>
       ELSE /\ compared' = [d \in Depends |-> props'[d]]
            /\ result' = [r \in Reads |-> props'[r]]
            /\ runs' = runs + 1

Spec == Init /\ [][Render]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ props \in Props
    /\ compared \in [Depends -> Value]
    /\ result \in [Reads -> Value]
    /\ runs \in Nat

(* The component shows what it would show without the cache. *)
ShowsTheProps == \A r \in Reads : result[r] = props[r]

ComparesTheProps == \A d \in Depends : compared[d] = props[d]

(* The block makes a new object only when a dependency changed. *)
Keeps == (\A d \in Depends : props'[d] = props[d]) => runs' = runs
KeepsTheObject == [][Keeps]_vars

(* For Dependencies.cfg: `props.a` holds `props.a.b`, whose value is the opposite of its holder's. *)
SmallHolder == [r \in Reads |-> IF r = "props.a.b" THEN "props.a" ELSE r]
SmallInside == [v \in Value |-> [p \in Place |-> IF p = "props.a.b" THEN 1 - v ELSE v]]
Bound == runs < 3
=============================================================================
