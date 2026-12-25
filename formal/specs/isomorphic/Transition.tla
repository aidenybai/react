----------------------------- MODULE Transition -----------------------------
(***************************************************************************)
(* Calls of `startTransition` in each other, and the types that             *)
(* `addTransitionType` gives them.  Nested transitions are one transition,  *)
(* so the renderer gets every type with the outermost one.  An error in a   *)
(* scope, now or later, is reported and not thrown.                         *)
(***************************************************************************)
EXTENDS Integers, Sequences

CONSTANT Names  \* the types

VARIABLES
    open,      \* the types of the running scopes, the outermost first
    added,     \* history: the types that were added since the outermost one began
    pending,   \* how many async scopes haven't settled
    last,      \* what the renderer heard about the last scope that returned
    reports,   \* how many errors were reported
    warnings   \* how many types were added where no transition is

vars == <<open, added, pending, last, reports, warnings>>

Init == /\ open = <<>> /\ added = <<>> /\ pending = 0
        /\ last = [depth |-> 0, isAsync |-> FALSE, types |-> <<>>]
        /\ reports = 0 /\ warnings = 0

Depth == Len(open)
Has(types, name) == \E n \in 1..Len(types) : types[n] = name
With(types, name) == IF Has(types, name) THEN types ELSE Append(types, name)

(* A nested scope starts with the types that the outer one has. *)
Open ==
    /\ open' = Append(open, added)
    /\ UNCHANGED <<added, pending, last, reports, warnings>>

(* Scopes that had types when the next one began share them with it. *)
AddInside(name) ==
    /\ Depth > 0
    /\ added' = With(added, name)
    /\ open' = [n \in 1..Depth |-> IF n = Depth \/ open[n] # <<>> THEN added' ELSE open[n]]
    /\ UNCHANGED <<pending, last, reports, warnings>>

(* After an `await` of an async scope no transition is there.  The type gets *)
(* one of its own.                                                           *)
AddOutside(name) ==
    /\ Depth = 0
    /\ last' = [depth |-> 1, isAsync |-> FALSE, types |-> <<name>>]
    /\ warnings' = IF pending = 0 THEN warnings + 1 ELSE warnings
    /\ UNCHANGED <<open, added, pending, reports>>

(* The outer scope gets the types of the one that ends. *)
Leave ==
    /\ Depth > 0
    /\ open' = [n \in 1..(Depth - 1) |->
                  IF n = Depth - 1 /\ open[Depth] # <<>> THEN open[Depth] ELSE open[n]]
    /\ added' = IF Depth = 1 THEN <<>> ELSE added
    /\ warnings' = warnings

Return(isAsync) ==
    /\ Leave
    /\ last' = [depth |-> Depth, isAsync |-> isAsync, types |-> open[Depth]]
    /\ pending' = IF isAsync THEN pending + 1 ELSE pending
    /\ reports' = reports

Throw ==
    /\ Leave
    /\ reports' = reports + 1
    /\ UNCHANGED <<pending, last>>

Settle(isError) ==
    /\ pending > 0
    /\ pending' = pending - 1
    /\ reports' = IF isError THEN reports + 1 ELSE reports
    /\ UNCHANGED <<open, added, last, warnings>>

Next ==
    \/ Open \/ Throw
    \/ \E name \in Names : AddInside(name) \/ AddOutside(name)
    \/ \E flag \in BOOLEAN : Return(flag) \/ Settle(flag)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ open \in Seq(Seq(Names)) /\ added \in Seq(Names)
    /\ pending \in Nat /\ reports \in Nat /\ warnings \in Nat

(* The innermost scope has every type.  The others have all or none yet. *)
SharesTypes ==
    /\ Depth > 0 => open[Depth] = added
    /\ \A n \in 1..Depth : open[n] \in {added, <<>>}
    /\ Depth = 0 => added = <<>>

AddsOnce == \A m, n \in 1..Len(added) : m # n => added[m] # added[n]

(* The renderer gets every type with the outermost scope. *)
KeepsTypes == [][Depth = 1 /\ last' # last => last'.types = added]_vars

(* For a finite search. *)
Small == Depth <= 3 /\ pending + reports + warnings <= 2
=============================================================================
