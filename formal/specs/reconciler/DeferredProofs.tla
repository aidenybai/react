--------------------------- MODULE DeferredProofs ---------------------------
EXTENDS Deferred, TLAPS

Inv == TypeOK /\ InOrder /\ CatchesUp

LEMMA Inductive == Inv /\ [Next]_vars => Inv'
  BY DEF Inv, TypeOK, InOrder, CatchesUp, Next, TypeUrgently, TypeLater, Work, IsBehind, vars

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, InOrder, CatchesUp
<1> QED BY <1>1, Inductive, PTL DEF Spec

THEOREM Monotone == Spec => NeverGoesBack
<1>1. Inv /\ [Next]_vars => [deferred <= deferred' /\ text <= text']_vars
  BY DEF Inv, TypeOK, InOrder, Next, TypeUrgently, TypeLater, Work, vars
<1> QED BY <1>1, Safety, PTL DEF Spec, NeverGoesBack
=============================================================================
