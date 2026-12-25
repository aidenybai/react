----------------------------- MODULE RefsProofs -----------------------------
EXTENDS Refs, TLAPS

ASSUME CountNat == Count \in Nat

Inv ==
    /\ TypeOK
    /\ HoldsItsOwner
    /\ IsOneToOne(wanted)

THEOREM Safety == Spec => []Inv
<1> USE CountNat, RefsNotNone
<1>0. \A o \in Owners : o # Empty
  BY DEF Owners, Empty
<1>1. Init => Inv
  <2> SUFFICES ASSUME Init PROVE Inv
    OBVIOUS
  <2>1. ASSUME NEW r \in Refs, NEW o \in Owners, wanted[o] = r PROVE current[r] = o
    BY <2>1 DEF Init, IsOneToOne
  <2>2. ASSUME NEW r \in Refs, NEW o \in Owners, current[r] = o PROVE wanted[o] = r
    BY <1>0, <2>2 DEF Init
  <2>3. TypeOK
    BY DEF Init, TypeOK
  <2> QED BY <2>1, <2>2, <2>3 DEF Init, Inv, HoldsItsOwner
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE Commit
    BY <2>1 DEF Commit, Inv, TypeOK, HoldsItsOwner
  <2>2. ASSUME NEW o \in Owners, Detach(o) PROVE Inv'
    <3>1. held[o] \in Refs
      BY <2>2 DEF Detach, IsStale, Inv, TypeOK, Owned
    <3>2. TypeOK'
      BY <2>2, <3>1 DEF Detach, Inv, TypeOK, Owned
    <3>3. HoldsItsOwner'
      BY <1>0, <2>2, <3>1 DEF Detach, Inv, TypeOK, Owned, HoldsItsOwner
    <3> QED BY <2>2, <3>2, <3>3 DEF Detach, Inv, IsOneToOne
  <2>3. ASSUME NEW o \in Owners, Attach(o) PROVE Inv'
    <3>1. wanted[o] \in Refs /\ held[o] = None
      BY <2>3 DEF Attach, Inv, TypeOK, Owned
    <3>2. TypeOK'
      BY <2>3, <3>1 DEF Attach, Inv, TypeOK, Owned
    <3>3. \A p \in Owners : held[p] # wanted[o]
      BY <2>3, <3>1 DEF Attach, IsStale, Inv, IsOneToOne
    <3>4. HoldsItsOwner'
      BY <1>0, <2>3, <3>1, <3>3 DEF Attach, Inv, TypeOK, Owned, HoldsItsOwner
    <3> QED BY <2>3, <3>2, <3>4 DEF Attach, Inv, IsOneToOne
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars, Inv, TypeOK, HoldsItsOwner, IsOneToOne
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Correct == Spec => []EndsRight
<1>1. Inv => EndsRight
  BY CountNat DEF Inv, TypeOK, HoldsItsOwner, EndsRight, Settled, Owners
<1> QED BY <1>1, Safety, PTL
=============================================================================
