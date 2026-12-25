---------------------------- MODULE ActionErrors ----------------------------
(***************************************************************************)
(* Actions of a component and of `React.startTransition`, which belongs to *)
(* none.  An error of the latter goes to `reportError` at once.  An error  *)
(* of a component's action reaches its boundary: once, when the component  *)
(* shows, and never while an `Activity` hides it.                          *)
(***************************************************************************)
EXTENDS Naturals, FiniteSets

CONSTANTS
    Api,    \* the ways to start an action
    Plain,  \* the one that belongs to no component
    Limit

VARIABLES
    pending,   \* how many actions of each run
    failures,  \* how many failed
    reported,  \* how many errors a boundary or `reportError` got
    hidden     \* whether the components are hidden

vars == <<pending, failures, reported, hidden>>

Init ==
    /\ pending = [api \in Api |-> 0]
    /\ failures = [api \in Api |-> 0]
    /\ reported = [api \in Api |-> 0]
    /\ hidden = FALSE

(* Each step may also commit.  A boundary gets the first error, and its component is gone. *)
Report ==
    /\ reported' \in [Api -> 0..Limit]
    /\ \A api \in Api \ {Plain} :
          \/ reported'[api] = reported[api]
          \/ /\ reported[api] = 0 /\ reported'[api] = 1
             /\ failures'[api] > 0
             /\ ~hidden'
    /\ reported'[Plain] = failures'[Plain]

Start(api) ==
    /\ pending' = [pending EXCEPT ![api] = @ + 1]
    /\ UNCHANGED <<failures, hidden>>
    /\ Report

StartAndFail(api) ==
    /\ failures' = [failures EXCEPT ![api] = @ + 1]
    /\ UNCHANGED <<pending, hidden>>
    /\ Report

Succeed(api) ==
    /\ pending[api] > 0
    /\ pending' = [pending EXCEPT ![api] = @ - 1]
    /\ UNCHANGED <<failures, hidden>>
    /\ Report

(* Also the action that waited for this one, which starts now and throws. *)
Fail(api) ==
    /\ pending[api] > 0
    /\ pending' = [pending EXCEPT ![api] = @ - 1]
    /\ failures' = [failures EXCEPT ![api] = @ + 1]
    /\ UNCHANGED hidden
    /\ Report

Toggle ==
    /\ hidden' = ~hidden
    /\ UNCHANGED <<pending, failures>>
    /\ Report

Work == UNCHANGED <<pending, failures, hidden>> /\ Report

Next ==
    \/ \E api \in Api : Start(api) \/ StartAndFail(api) \/ Succeed(api) \/ Fail(api)
    \/ Toggle
    \/ Work

Spec == Init /\ [][Next]_vars

StateConstraint == \A api \in Api : pending[api] + failures[api] < Limit
-----------------------------------------------------------------------------
TypeOK ==
    /\ pending \in [Api -> Nat]
    /\ failures \in [Api -> Nat]
    /\ reported \in [Api -> Nat]
    /\ hidden \in BOOLEAN

(* Nothing is reported that didn't happen, and nothing twice. *)
NoneIsMadeUp == \A api \in Api : reported[api] <= failures[api]

OncePerComponent == \A api \in Api \ {Plain} : reported[api] <= 1

(* Without a component, every error is reported as soon as it happens. *)
PlainIsReported == reported[Plain] = failures[Plain]

(* An error waits as long as nobody can see its component. *)
HiddenIsSilent == [][hidden' => \A api \in Api \ {Plain} : reported'[api] = reported[api]]_vars
=============================================================================
