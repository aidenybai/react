------------------------------- MODULE Taint -------------------------------
(***************************************************************************)
(* The registry of `taintUniqueValue`.  A value may not reach the client    *)
(* while an object that owns it is alive.  A request that is under way when *)
(* the last owner dies may still have a copy, so the value stays tainted    *)
(* until that request ends.  The registry keeps only a count for a value.   *)
(***************************************************************************)
EXTENDS Integers, FiniteSets

CONSTANTS
    Values,
    Taints,    \* the calls of taintUniqueValue
    Requests,
    Nobody     \* in the place of a request: the owner itself is alive

ASSUME Types == Nobody \notin Requests /\ IsFiniteSet(Requests)

VARIABLES
    made,   \* the calls so far
    uses,   \* why a value is tainted: the value, the call, and a request or Nobody
    open,   \* the requests under way
    ended,  \* the requests that are done
    count   \* what the registry has for each value, 0 when it has nothing

vars == <<made, uses, open, ended, count>>

UsesOf(value) == {use \in uses : use[1] = value}

Init == /\ made = {} /\ uses = {} /\ open = {} /\ ended = {}
        /\ count = [value \in Values |-> 0]

Taint(value, taint) ==
    /\ taint \notin made
    /\ made' = made \cup {taint}
    /\ uses' = uses \cup {<<value, taint, Nobody>>}
    /\ count' = [count EXCEPT ![value] = count[value] + 1]
    /\ UNCHANGED <<open, ended>>

(* The owner is garbage, so each open request takes its place. *)
Die(value, taint) ==
    /\ <<value, taint, Nobody>> \in uses
    /\ uses' = (uses \ {<<value, taint, Nobody>>})
                    \cup {<<value, taint, request>> : request \in open}
    /\ count' = [count EXCEPT ![value] = count[value] - 1 + Cardinality(open)]
    /\ UNCHANGED <<made, open, ended>>

Start(request) ==
    /\ request \notin open \cup ended
    /\ open' = open \cup {request}
    /\ UNCHANGED <<made, uses, ended, count>>

End(request) ==
    /\ request \in open
    /\ open' = open \ {request}
    /\ ended' = ended \cup {request}
    /\ uses' = {use \in uses : use[3] # request}
    /\ count' = [value \in Values |->
                    count[value] - Cardinality({use \in UsesOf(value) : use[3] = request})]
    /\ made' = made

Next ==
    \/ \E value \in Values, taint \in Taints : Taint(value, taint) \/ Die(value, taint)
    \/ \E request \in Requests : Start(request) \/ End(request)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ made \subseteq Taints
    /\ uses \subseteq Values \X made \X (open \cup {Nobody})
    /\ open \subseteq Requests
    /\ ended \subseteq Requests
    /\ count \in [Values -> Nat]

(* No count is lost and none is left over. *)
CountsUses ==
    \A value \in Values : /\ IsFiniteSet(UsesOf(value))
                          /\ count[value] = Cardinality(UsesOf(value))

(* A value is in the registry as long as something may still have it. *)
Protects == \A value \in Values : count[value] > 0 <=> UsesOf(value) # {}

(* While its owner lives, or a request that was open when it died. *)
OneUse == \A use, other \in uses : use[2] = other[2] /\ use[3] = Nobody => use = other
=============================================================================
