-------------------------- MODULE DehydratedProofs --------------------------
EXTENDS Dehydrated, TLAPS

ASSUME CountNat == Count \in Nat /\ Limit \in Nat

Inv == TypeOK /\ NoMix /\ OutsideIn /\ HydratesDone

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> USE CountNat DEF Boundaries, Versions
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. ASSUME NEW b \in Boundaries, Finish(b) PROVE Inv'
  BY <1>1 DEF Finish, Inv, TypeOK, NoMix, OutsideIn, HydratesDone, IsDehydrated
<1>2. CASE Update
  BY <1>2 DEF Update, Inv, TypeOK, NoMix, OutsideIn, HydratesDone, IsDehydrated
<1>3. ASSUME NEW b \in Boundaries, Hydrate(b) PROVE Inv'
  BY <1>3 DEF Hydrate, CanHydrate, IsReached, Inv, TypeOK, NoMix, OutsideIn, HydratesDone,
      IsDehydrated
<1>4. ASSUME NEW b \in Boundaries, Recover(b) PROVE Inv'
  BY <1>4 DEF Recover, IsReached, Inv, TypeOK, NoMix, OutsideIn, HydratesDone, IsDehydrated
<1>5. CASE Apply
  BY <1>5 DEF Apply, Inv, TypeOK, NoMix, OutsideIn, HydratesDone, IsDehydrated
<1>6. CASE UNCHANGED vars
  BY <1>6 DEF vars, Inv, TypeOK, NoMix, OutsideIn, HydratesDone, IsDehydrated
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5, <1>6 DEF Next, React

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY CountNat DEF Versions, Init, Inv, TypeOK, NoMix, OutsideIn, HydratesDone, IsDehydrated
<1> QED BY <1>1, Step, PTL DEF Spec

THEOREM HydratesOnce == Spec => Once
<1>1. Inv /\ [Next]_vars => [\A b \in Boundaries : ~IsDehydrated(b) => client'[b] = client[b]]_vars
  <2> SUFFICES ASSUME Inv, Next, NEW b \in Boundaries, ~IsDehydrated(b)
               PROVE client'[b] = client[b]
    BY DEF vars
  <2>1. ASSUME NEW c \in Boundaries, Finish(c) \/ Hydrate(c) PROVE client'[b] = client[b]
    BY <2>1 DEF Finish, Hydrate, CanHydrate, IsDehydrated, Inv, TypeOK
  <2>2. ASSUME NEW c \in Boundaries, Recover(c) PROVE client'[b] = client[b]
    <3>1. c \in Nat /\ b \in Nat
      BY CountNat DEF Boundaries
    <3>2. ~(b >= c)
      BY <2>2, <3>1 DEF Recover, IsDehydrated, Inv, OutsideIn
    <3> QED BY <2>2, <3>2 DEF Recover
  <2>3. CASE Update \/ Apply
    BY <2>3 DEF Update, Apply, IsDehydrated
  <2> QED BY <2>1, <2>2, <2>3 DEF Next, React
<1> QED BY <1>1, Safety, PTL DEF Spec, Once
=============================================================================
