---------------------------- MODULE RefreshProofs ----------------------------
EXTENDS Refresh, TLAPS

ASSUME ConstantTypes == Edits \in Nat /\ Clicks \in Nat

Inv == TypeOK /\ FollowsTheCode /\ NoStateWithoutRoot

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Inv, TypeOK, FollowsTheCode, NoStateWithoutRoot, Version, Shown
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE ConstantTypes DEF Inv, TypeOK, FollowsTheCode, NoStateWithoutRoot
  <2>0. Last \in Version
    <3>1. CASE pending = <<>>
      BY <3>1 DEF Last
    <3>2. CASE pending # <<>>
      BY <3>2 DEF Last
    <3> QED BY <3>1, <3>2
  <2>1. ASSUME NEW hooks \in {"x", "y"}, NEW throws \in BOOLEAN, Edit(hooks, throws) PROVE Inv'
    <3>1. [number |-> Last.number + 1, hooks |-> hooks, throws |-> throws] \in Version
      BY <2>0 DEF Version
    <3> QED BY <2>1, <3>1 DEF Edit
  <2>2. CASE Refresh
    BY <2>0, <2>2 DEF Refresh, Shown
  <2>3. CASE Click
    BY <2>3 DEF Click
  <2>4. CASE Remove
    BY <2>4 DEF Remove
  <2>5. CASE Render
    BY <2>5 DEF Render, Shown
  <2>6. CASE UNCHANGED vars
    BY <2>6 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

(* An edit that keeps the hooks keeps the state. *)
THEOREM KeepsState ==
    Spec => [][Refresh /\ SameHooks /\ root = "alive" /\ ~Last.throws => count' = count]_vars
<1>1. Inv /\ [Next]_vars
        => [Refresh /\ SameHooks /\ root = "alive" /\ ~Last.throws => count' = count]_vars
  BY DEF Inv, FollowsTheCode, Refresh, Shown, vars
<1> QED BY <1>1, Safety, PTL DEF Spec
=============================================================================
