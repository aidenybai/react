-------------------------- MODULE HiddenTreeProofs --------------------------
EXTENDS HiddenTree, TLAPS

Inv == TypeOK /\ ShowsWholeUpdates /\ EffectsAreThoseOfTheScreen

LEMMA Step == Inv /\ [Next]_vars => Inv' /\ inside <= inside' /\ outside <= outside'
  BY DEF Inv, TypeOK, ShowsWholeUpdates, EffectsAreThoseOfTheScreen, Next, Add, Work, Commit, vars

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, ShowsWholeUpdates, EffectsAreThoseOfTheScreen
<1> QED BY <1>1, Step, PTL DEF Spec

THEOREM Keeps == Spec => KeepsState
<1>1. Inv /\ [Next]_vars => [inside <= inside' /\ outside <= outside']_vars
  BY Step
<1> QED BY <1>1, Safety, PTL DEF Spec, KeepsState
=============================================================================
