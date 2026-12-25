------------------------------- MODULE Cache -------------------------------
(***************************************************************************)
(* A function in `cache()`, while its dispatcher keeps one cache.  Every    *)
(* list of arguments has its own entry.  Calls with the same list get the   *)
(* result or the error of the first one.  Only a thenable that the function *)
(* throws, to suspend, leaves the cache once it settles.                    *)
(***************************************************************************)
EXTENDS Integers

CONSTANTS Keys, Limit  \* the lists of arguments, and how often the function runs

ASSUME Types == Limit \in Nat

VARIABLES
    entry,    \* what the cache has for each list
    runs,     \* how often the function ran for each list
    expired,  \* how many entries of each list left the cache
    answer    \* what the last call returned or threw

vars == <<entry, runs, expired, answer>>

Kinds == {"value", "error", "suspends"}
None == [kind |-> "none", run |-> 0]
Result == [kind : Kinds, run : Nat]

Total(limit) == \A key \in Keys : runs[key] < limit

Init == /\ entry = [key \in Keys |-> None]
        /\ runs = [key \in Keys |-> 0]
        /\ expired = [key \in Keys |-> 0]
        /\ answer = None

Hit(key) ==
    /\ entry[key] # None
    /\ answer' = entry[key]
    /\ UNCHANGED <<entry, runs, expired>>

Miss(key, kind) ==
    /\ entry[key] = None
    /\ Total(Limit)
    /\ runs' = [runs EXCEPT ![key] = runs[key] + 1]
    /\ entry' = [entry EXCEPT ![key] = [kind |-> kind, run |-> runs[key] + 1]]
    /\ answer' = entry'[key]
    /\ expired' = expired

Settle(key) ==
    /\ entry[key].kind = "suspends"
    /\ entry' = [entry EXCEPT ![key] = None]
    /\ expired' = [expired EXCEPT ![key] = expired[key] + 1]
    /\ UNCHANGED <<runs, answer>>

Next == \E key \in Keys : Hit(key) \/ Settle(key) \/ \E kind \in Kinds : Miss(key, kind)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ entry \in [Keys -> Result \cup {None}]
    /\ runs \in [Keys -> Nat]
    /\ expired \in [Keys -> Nat]

(* The function runs once, and once more for each entry that expired. *)
RunsOnce ==
    \A key \in Keys :
        runs[key] = expired[key] + (IF entry[key] = None THEN 0 ELSE 1)

(* For a finite search. *)
Small == \A key \in Keys : runs[key] <= 1 /\ (key > 2 => runs[key] = 0)

(* The entry is the result of the last run. *)
KeepsLast == \A key \in Keys : entry[key] # None => entry[key].run = runs[key]
=============================================================================
