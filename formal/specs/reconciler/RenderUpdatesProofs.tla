------------------------ MODULE RenderUpdatesProofs ------------------------
EXTENDS RenderUpdates, TLAPS

ASSUME AmountType == Amount \subseteq Nat

Inv == TypeOK /\ NothingInBetween /\ CountsOnce /\ NothingMadeUp

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE AmountType DEF Inv, TypeOK, NothingInBetween, CountsOnce, NothingMadeUp
<1>1. ASSUME NEW amount \in Amount, Add(amount) PROVE Inv'
  <2>1. amount \in Nat
    OBVIOUS
  <2> QED BY <1>1, <2>1 DEF Add, Work
<1>2. CASE Bump
  BY <1>2 DEF Bump, Work
<1>3. CASE UNCHANGED <<added, bumps>> /\ Work
  BY <1>3 DEF Work
<1>4. CASE UNCHANGED vars
  BY <1>4 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, NothingInBetween, CountsOnce, NothingMadeUp
<1> QED BY <1>1, Step, PTL DEF Spec
=============================================================================
