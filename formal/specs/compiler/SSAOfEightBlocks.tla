-------------------------- MODULE SSAOfEightBlocks --------------------------
(* SSA for the functions of SSA.tla.ts. SSA.cfg checks all programs of two blocks. *)
EXTENDS Integers

VARIABLES isCompiled, next, sets, phis, enter, known, at, value, held

Eight == INSTANCE SSA WITH Block <- 0..7, Entry <- 0, Value <- 0..3

vars == Eight!vars
Init == Eight!Init
Next == Eight!Next
Spec == Init /\ [][Next]_vars
=============================================================================
