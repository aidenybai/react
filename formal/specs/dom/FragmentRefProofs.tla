------------------------- MODULE FragmentRefProofs --------------------------
EXTENDS FragmentRef, TLAPS

ASSUME ConstantTypes == Count \in Nat /\ Kinds \in Nat

Inv == TypeOK /\ EachChildHasAll /\ NothingLeaks

THEOREM Safety == Spec => []Inv
<1> USE DEF Inv, TypeOK, EachChildHasAll, NothingLeaks, Expected
<1>1. Init => Inv
  BY DEF Init
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW some \in SUBSET Children, Render(some) PROVE Inv'
    BY <2>1 DEF Render
  <2>2. ASSUME NEW item \in Items, Add(item) PROVE Inv'
    BY <2>2 DEF Add
  <2>3. ASSUME NEW item \in Items, Remove(item) PROVE Inv'
    BY <2>3 DEF Remove
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
