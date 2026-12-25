--------------------------- MODULE EffectsProofs ---------------------------
EXTENDS Effects, TLAPS

ASSUME FirstDepType == FirstDep \in Dep

Inv == TypeOK /\ LayoutIsInStep /\ NeverTwoOfAKind

LEMMA Single == TypeOK => NeverTwoOfAKind
  BY DEF TypeOK, NeverTwoOfAKind, Contents

LEMMA Step == TypeOK /\ LayoutIsInStep /\ [Next]_vars => TypeOK' /\ LayoutIsInStep'
<1> SUFFICES ASSUME TypeOK, LayoutIsInStep, [Next]_vars PROVE TypeOK' /\ LayoutIsInStep'
  OBVIOUS
<1> USE DEF TypeOK, LayoutIsInStep
<1>1. ASSUME NEW contents \in Contents, Ask(contents) PROVE TypeOK' /\ LayoutIsInStep'
  BY <1>1 DEF Ask, Work
<1>2. CASE UNCHANGED asked /\ Work
  BY <1>2 DEF Work
<1>3. CASE UNCHANGED vars
  BY <1>3 DEF vars
<1> QED BY <1>1, <1>2, <1>3 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => TypeOK /\ LayoutIsInStep
  BY FirstDepType DEF Init, TypeOK, LayoutIsInStep, Contents
<1> QED BY <1>1, Step, Single, PTL DEF Spec, Inv

THEOREM Order == Spec => NeverTwoBehind
<1>1. TypeOK /\ LayoutIsInStep /\ [Next]_vars => [layout' # layout => passive' \in {layout, layout'}]_vars
  BY DEF Next, Ask, Work, LayoutIsInStep, vars
<1>2. Spec => [](TypeOK /\ LayoutIsInStep)
  BY Safety, PTL DEF Inv
<1> QED BY <1>1, <1>2, PTL DEF Spec, NeverTwoBehind
=============================================================================
