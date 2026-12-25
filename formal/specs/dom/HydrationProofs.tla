-------------------------- MODULE HydrationProofs ---------------------------
EXTENDS Hydration, TLAPS

ASSUME ConstantTypes == Limit \in Nat

Inv == TypeOK /\ EntersOnlyThePointer /\ WaitsForCode /\ HandlesEachClick

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes
        DEF Inv, TypeOK, EntersOnlyThePointer, WaitsForCode, HandlesEachClick, Boundaries, CanHydrate
<1>1. Init => Inv
  BY DEF Init
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW boundary \in Boundaries, Click(boundary) PROVE Inv'
    <3>1. CASE CanHydrate(boundary)
      BY <2>1, <3>1 DEF Click, Hydrates, Tells
    <3>2. CASE ~CanHydrate(boundary)
      BY <2>1, <3>2 DEF Click, Hydrates, Tells
    <3> QED BY <3>1, <3>2
  <2>2. ASSUME NEW to \in Boundaries \cup {0}, Move(to) PROVE Inv'
    BY <2>2 DEF Move, Hydrates
  <2>3. CASE Load
    BY <2>3 DEF Load
  <2>4. CASE Work
    BY <2>4 DEF Work, Hydrates, Tells
  <2>5. CASE UNCHANGED vars
    BY <2>5 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Keeps == Spec => NeverDehydrates
<1>1. [Next]_vars => [hydrated \subseteq hydrated']_vars
  BY DEF Next, Click, Hydrates, Move, Load, Work
<1> QED BY <1>1, PTL DEF Spec, NeverDehydrates
=============================================================================
