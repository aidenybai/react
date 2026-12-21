---------------------------- MODULE ReactLaneAlgebra ----------------------------
EXTENDS Integers, FiniteSets

SyncLane       == 1
InputLane      == 2
DefaultLane    == 3
TransitionLane == 4
RetryLane      == 5
IdleLane       == 6

AllLanes       == {SyncLane, InputLane, DefaultLane, TransitionLane, RetryLane, IdleLane}
NonIdleLanes   == {SyncLane, InputLane, DefaultLane, TransitionLane, RetryLane}
IdleLanes      == {IdleLane}
ExpirableLanes == {SyncLane, InputLane, DefaultLane, TransitionLane}

MergeLanes(A, B)     == A \cup B
RemoveLanes(A, B)    == A \ B
IntersectLanes(A, B) == A \cap B
IsSubset(set, sub)   == sub \subseteq set

=================================================================================
