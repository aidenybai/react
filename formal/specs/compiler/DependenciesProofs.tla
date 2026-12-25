------------------------- MODULE DependenciesProofs -------------------------
EXTENDS Dependencies, TLAPS

Inv == TypeOK /\ ShowsTheProps /\ ComparesTheProps

LEMMA PropsType ==
    ASSUME NEW p \in Props
    PROVE  /\ [d \in Depends |-> p[d]] \in [Depends -> Value]
           /\ [r \in Reads |-> p[r]] \in [Reads -> Value]
  BY Covered DEF Props

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY PropsType DEF Init, Inv, TypeOK, ShowsTheProps, ComparesTheProps
<1>2. Inv /\ [Render]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Render]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv, TypeOK, ShowsTheProps, ComparesTheProps
  <2>1. CASE Render /\ isCached'
    <3>1. \A d \in Depends : props'[d] = compared[d] /\ compared[d] = props[d]
      BY <2>1 DEF Render
    <3>2. ASSUME NEW r \in Reads PROVE props'[r] = props[r]
      <4>1. Holder[r] \in Depends
        BY Covered
      <4>2. props'[r] = Inside[props'[Holder[r]]][r] /\ props[r] = Inside[props[Holder[r]]][r]
        BY <2>1 DEF Render, Props
      <4> QED BY <3>1, <4>1, <4>2
    <3> QED BY <2>1, <3>1, <3>2 DEF Render
  <2>2. CASE Render /\ ~isCached'
    BY <2>2, PropsType DEF Render
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars
  <2> QED BY <2>1, <2>2, <2>3
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Spec => KeepsTheObject
<1>1. Inv /\ [Render]_vars => [Keeps]_vars
  BY DEF Inv, ComparesTheProps, Render, Keeps
<1> QED BY <1>1, Safety, PTL DEF Spec, KeepsTheObject
=============================================================================
