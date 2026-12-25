-------------------------- MODULE ControlledProofs --------------------------
EXTENDS Controlled, TLAPS

ASSUME ConstantTypes == Count \in Nat \ {0}

Inv == TypeOK /\ ShowsState

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Values, First, Inv, TypeOK, ShowsState
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE ConstantTypes DEF Values, Inv, TypeOK, ShowsState, Commit
  <2>1. ASSUME NEW value \in Values, NEW answer \in Answers, Edit(value, answer) PROVE Inv'
    BY <2>1 DEF Edit
  <2>2. ASSUME NEW value \in Values, Set(value) PROVE Inv'
    BY <2>2 DEF Set
  <2>3. CASE Work
    BY <2>3 DEF Work
  <2>4. CASE Rest
    BY <2>4 DEF Rest
  <2>5. CASE UNCHANGED vars
    BY <2>5 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Tells == Spec => TellsEachEdit
<1>1. [Next]_vars => [told' = 1 <=> \E value \in Values, answer \in Answers : Edit(value, answer)]_vars
  BY DEF Next, Edit, Set, Work, Rest, Commit, vars
<1> QED BY <1>1, PTL DEF Spec, TellsEachEdit
=============================================================================
