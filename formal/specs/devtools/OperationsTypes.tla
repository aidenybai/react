--------------------------- MODULE OperationsTypes ---------------------------
(***************************************************************************)
(* The protocol of Operations with the pages of OperationsTypes.tla.ts. A  *)
(* place ends with the type of its element, so a component of another type *)
(* is another component. OperationsProofs holds for any trees.             *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS Trees, Limit
VARIABLES page, wire, store, connected

Protocol == INSTANCE Operations

Spec == Protocol!Init /\ [][Protocol!Next]_(Protocol!vars)
Arrives == Protocol!Arrives
Exact == Protocol!Exact
=============================================================================
