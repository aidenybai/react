-------------------------- MODULE ReactInvariantsProof --------------------------
(*
 * Composed Unbounded TLAPM Proof Module.
 * Reuses formal/proofs/ReactLaneAlgebra.tla via EXTENDS (no redefinition!).
 * Verified directly by `tla tlapm formal/proofs/ReactInvariantsProof.tla`.
 *)
EXTENDS ReactLaneAlgebra, TLAPS

THEOREM NonIdleAndIdleDisjoint ==
  NonIdleLanes \cap IdleLanes = {}
  BY DEF NonIdleLanes, IdleLanes, SyncLane, InputLane, DefaultLane, TransitionLane, RetryLane, IdleLane

THEOREM AllLanesPartition ==
  NonIdleLanes \cup IdleLanes = AllLanes
  BY DEF AllLanes, NonIdleLanes, IdleLanes

THEOREM ExpirableSubsetNonIdle ==
  ExpirableLanes \subseteq NonIdleLanes
  BY DEF ExpirableLanes, NonIdleLanes

THEOREM RetryAndIdleNotExpirable ==
  RetryLane \notin ExpirableLanes /\ IdleLane \notin ExpirableLanes
  BY DEF ExpirableLanes, SyncLane, InputLane, DefaultLane, TransitionLane, RetryLane, IdleLane

THEOREM MergeLanesCommutative ==
  \A A, B \in SUBSET AllLanes : MergeLanes(A, B) = MergeLanes(B, A)
  BY DEF MergeLanes

THEOREM MergeLanesAssociative ==
  \A A, B, C \in SUBSET AllLanes :
    MergeLanes(MergeLanes(A, B), C) = MergeLanes(A, MergeLanes(B, C))
  BY DEF MergeLanes

THEOREM MergeLanesIdempotent ==
  \A A \in SUBSET AllLanes : MergeLanes(A, A) = A
  BY DEF MergeLanes

THEOREM RemoveLanesDisjoint ==
  \A A, B \in SUBSET AllLanes : IntersectLanes(RemoveLanes(A, B), B) = {}
  BY DEF RemoveLanes, IntersectLanes

THEOREM RemoveLanesSubset ==
  \A A, B \in SUBSET AllLanes : IsSubset(A, RemoveLanes(A, B))
  BY DEF RemoveLanes, IsSubset

THEOREM MergePreservesSubset ==
  \A A, B \in SUBSET AllLanes :
    IsSubset(MergeLanes(A, B), A) /\ IsSubset(MergeLanes(A, B), B)
  BY DEF MergeLanes, IsSubset

(*
 * Inductive proof of Root lane invariants across arbitrary unbounded updates & commits.
 *)
VARIABLES pending, suspended, pinged, expired
vars == <<pending, suspended, pinged, expired>>

TypeOK ==
  /\ pending \subseteq AllLanes
  /\ suspended \subseteq AllLanes
  /\ pinged \subseteq AllLanes
  /\ expired \subseteq AllLanes

RootLaneInv ==
  /\ TypeOK
  /\ suspended \subseteq pending
  /\ pinged \subseteq suspended
  /\ expired \subseteq pending
  /\ expired \subseteq ExpirableLanes

Init ==
  /\ pending = {}
  /\ suspended = {}
  /\ pinged = {}
  /\ expired = {}

MarkUpdated(l) ==
  /\ l \in AllLanes
  /\ pending' = MergeLanes(pending, {l})
  /\ IF l # IdleLane
     THEN /\ suspended' = {}
          /\ pinged' = {}
     ELSE /\ UNCHANGED <<suspended, pinged>>
  /\ UNCHANGED expired

MarkSuspended(S) ==
  /\ S \subseteq pending
  /\ suspended' = MergeLanes(suspended, S)
  /\ pinged' = RemoveLanes(pinged, S)
  /\ UNCHANGED <<pending, expired>>

MarkPinged(P) ==
  /\ P \subseteq AllLanes
  /\ pinged' = MergeLanes(pinged, IntersectLanes(suspended, P))
  /\ UNCHANGED <<pending, suspended, expired>>

MarkExpired(l) ==
  /\ l \in IntersectLanes(pending, ExpirableLanes)
  /\ expired' = MergeLanes(expired, {l})
  /\ UNCHANGED <<pending, suspended, pinged>>

MarkFinished(rem) ==
  /\ rem \subseteq pending
  /\ pending' = rem
  /\ suspended' = {}
  /\ pinged' = {}
  /\ expired' = IntersectLanes(expired, rem)

Next ==
  \/ \E l \in AllLanes : MarkUpdated(l)
  \/ \E S \in SUBSET pending : MarkSuspended(S)
  \/ \E P \in SUBSET AllLanes : MarkPinged(P)
  \/ \E l \in IntersectLanes(pending, ExpirableLanes) : MarkExpired(l)
  \/ \E rem \in SUBSET pending : MarkFinished(rem)

Spec == Init /\ [][Next]_vars

THEOREM RootLaneInvariance == Spec => []RootLaneInv
<1>1. Init => RootLaneInv
  BY DEF Init, RootLaneInv, TypeOK
<1>2. RootLaneInv /\ [Next]_vars => RootLaneInv'
  <2> SUFFICES ASSUME RootLaneInv, [Next]_vars PROVE RootLaneInv' OBVIOUS
  <2>1. ASSUME NEW l \in AllLanes, MarkUpdated(l) PROVE RootLaneInv'
    BY <2>1 DEF RootLaneInv, TypeOK, MarkUpdated, MergeLanes
  <2>2. ASSUME NEW S \in SUBSET pending, MarkSuspended(S) PROVE RootLaneInv'
    BY <2>2 DEF RootLaneInv, TypeOK, MarkSuspended, MergeLanes, RemoveLanes
  <2>3. ASSUME NEW P \in SUBSET AllLanes, MarkPinged(P) PROVE RootLaneInv'
    BY <2>3 DEF RootLaneInv, TypeOK, MarkPinged, MergeLanes, IntersectLanes
  <2>4. ASSUME NEW l \in IntersectLanes(pending, ExpirableLanes), MarkExpired(l) PROVE RootLaneInv'
    BY <2>4 DEF RootLaneInv, TypeOK, MarkExpired, MergeLanes, IntersectLanes, ExpirableLanes, AllLanes
  <2>5. ASSUME NEW rem \in SUBSET pending, MarkFinished(rem) PROVE RootLaneInv'
    BY <2>5 DEF RootLaneInv, TypeOK, MarkFinished, IntersectLanes
  <2>6. CASE UNCHANGED vars
    BY <2>6 DEF RootLaneInv, TypeOK, vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

=================================================================================
