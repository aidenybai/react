------------------------------ MODULE Handles -------------------------------
(***************************************************************************)
(* The handle that a component gives to its parent.  It comes and goes     *)
(* with the component on the screen, and is of the same version.           *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit
ASSUME ConstantType == Limit \in Nat

VARIABLES
    version,    \* the version that updates asked for
    visible,    \* whether the component is on the screen
    shown,      \* its version there, or 0
    hasHandle,  \* whether the ref has a handle
    handle      \* the version of the handle, or 0

vars == <<version, visible, shown, hasHandle, handle>>

Init == version = 0 /\ visible = TRUE /\ shown = 0 /\ hasHandle = TRUE /\ handle = 0

Commit ==
    /\ visible' \in BOOLEAN
    /\ shown' \in IF visible' THEN shown..version' ELSE {0}
    /\ hasHandle' = visible'
    /\ handle' = shown'

Next ==
    /\ version' \in {version, version + 1} /\ version' <= Limit
    /\ Commit \/ UNCHANGED <<visible, shown, hasHandle, handle>>

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ version \in 0..Limit /\ shown \in 0..version /\ handle \in 0..version
    /\ visible \in BOOLEAN /\ hasHandle \in BOOLEAN

InStep == hasHandle = visible /\ handle = shown

NeverGoesBack == [][visible /\ visible' => handle' >= handle]_vars
=============================================================================
