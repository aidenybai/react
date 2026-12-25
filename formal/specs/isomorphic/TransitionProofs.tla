-------------------------- MODULE TransitionProofs --------------------------
EXTENDS Transition, TLAPS

Inv == TypeOK /\ SharesTypes /\ AddsOnce

LEMMA WithTypes ==
    ASSUME NEW types \in Seq(Names), NEW name \in Names,
           \A m, n \in 1..Len(types) : m # n => types[m] # types[n]
    PROVE  /\ With(types, name) \in Seq(Names)
           /\ \A m, n \in 1..Len(With(types, name)) :
                m # n => With(types, name)[m] # With(types, name)[n]
<1>1. CASE Has(types, name)
  BY <1>1 DEF With
<1>2. CASE ~Has(types, name)
  <2> DEFINE longer == Append(types, name)
  <2>1. /\ longer \in Seq(Names) /\ Len(longer) = Len(types) + 1 /\ Len(types) \in Nat
        /\ longer[Len(types) + 1] = name /\ \A n \in 1..Len(types) : longer[n] = types[n]
    OBVIOUS
  <2>2. \A n \in 1..Len(types) : types[n] # name
    BY <1>2 DEF Has
  <2>3. With(types, name) = longer
    BY <1>2 DEF With
  <2> HIDE DEF longer
  <2>4. ASSUME NEW m \in 1..Len(longer), NEW n \in 1..Len(longer), m # n
        PROVE  longer[m] # longer[n]
    BY <2>1, <2>2, <2>4
  <2> QED BY <2>1, <2>3, <2>4
<1> QED BY <1>1, <1>2

LEMMA OpenInv == ASSUME Inv, Open PROVE Inv'
<1>1. /\ Len(open) \in Nat /\ open' \in Seq(Seq(Names)) /\ Len(open') = Len(open) + 1
      /\ open'[Len(open) + 1] = added /\ \A n \in 1..Len(open) : open'[n] = open[n]
  BY DEF Inv, TypeOK, Open
<1>2. SharesTypes'
  BY <1>1 DEF Inv, SharesTypes, Depth, Open
<1> QED BY <1>1, <1>2 DEF Inv, TypeOK, AddsOnce, Open

LEMMA AddInv == ASSUME Inv, NEW name \in Names, AddInside(name) PROVE Inv'
<1>1. added' \in Seq(Names) /\ AddsOnce'
  BY WithTypes DEF Inv, TypeOK, AddsOnce, AddInside
<1>2. Len(open) \in Nat /\ Len(open) > 0 /\ \A n \in 1..Len(open) : open[n] \in Seq(Names)
  BY DEF Inv, TypeOK, AddInside, Depth
<1>3. open' = [n \in 1..Len(open) |-> IF n = Len(open) \/ open[n] # <<>> THEN added' ELSE open[n]]
  BY DEF AddInside, Depth
<1>4. open' \in Seq(Seq(Names)) /\ Len(open') = Len(open)
  BY <1>1, <1>2, <1>3
<1>5. SharesTypes'
  BY <1>2, <1>3, <1>4 DEF Inv, SharesTypes, Depth
<1> QED BY <1>1, <1>4, <1>5 DEF Inv, TypeOK, AddInside

LEMMA LeaveInv ==
    ASSUME Inv, Leave
    PROVE  open' \in Seq(Seq(Names)) /\ added' \in Seq(Names) /\ SharesTypes' /\ AddsOnce'
<1>1. Len(open) \in Nat /\ Len(open) > 0 /\ \A n \in 1..Len(open) : open[n] \in Seq(Names)
  BY DEF Inv, TypeOK, Leave, Depth
<1>2. open[Len(open)] = added /\ \A n \in 1..Len(open) : open[n] \in {added, <<>>}
  BY <1>1 DEF Inv, SharesTypes, Depth
<1>3. open' = [n \in 1..(Len(open) - 1) |->
                 IF n = Len(open) - 1 /\ added # <<>> THEN added ELSE open[n]]
  BY <1>2 DEF Leave, Depth
<1>4. added \in Seq(Names) /\ <<>> \in Seq(Names)
  BY DEF Inv, TypeOK
<1>5. open' \in Seq(Seq(Names)) /\ Len(open') = Len(open) - 1
  BY <1>1, <1>3, <1>4
<1>6. added' = IF Len(open) = 1 THEN <<>> ELSE added
  BY DEF Leave, Depth
<1>7. AddsOnce'
  BY <1>6 DEF Inv, AddsOnce
<1>8. SharesTypes'
  BY <1>1, <1>2, <1>3, <1>5, <1>6 DEF SharesTypes, Depth
<1> QED BY <1>4, <1>5, <1>6, <1>7, <1>8

LEMMA NextInv == ASSUME Inv, [Next]_vars PROVE Inv'
<1>1. CASE UNCHANGED vars
  BY <1>1 DEF vars, Inv, TypeOK, SharesTypes, AddsOnce, Depth
<1>2. CASE Open
  BY <1>2, OpenInv
<1>3. ASSUME NEW name \in Names, AddInside(name) PROVE Inv'
  BY <1>3, AddInv
<1>4. ASSUME NEW name \in Names, AddOutside(name) PROVE Inv'
  BY <1>4 DEF AddOutside, Inv, TypeOK, SharesTypes, AddsOnce, Depth
<1>5. ASSUME NEW flag \in BOOLEAN, Return(flag) PROVE Inv'
  BY <1>5, LeaveInv DEF Return, Leave, Inv, TypeOK
<1>6. CASE Throw
  BY <1>6, LeaveInv DEF Throw, Leave, Inv, TypeOK
<1>7. ASSUME NEW flag \in BOOLEAN, Settle(flag) PROVE Inv'
  BY <1>7 DEF Settle, Inv, TypeOK, SharesTypes, AddsOnce, Depth
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5, <1>6, <1>7 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, SharesTypes, AddsOnce, Depth
<1> QED BY <1>1, NextInv, PTL DEF Spec

THEOREM Types == Spec => KeepsTypes
<1>1. Inv /\ [Next]_vars => [Depth = 1 /\ last' # last => last'.types = added]_vars
  <2> SUFFICES ASSUME Inv, Next, Depth = 1, last' # last PROVE last'.types = added
    BY DEF vars
  <2>1. open[Depth] = added
    BY DEF Inv, SharesTypes
  <2>2. PICK flag \in BOOLEAN : Return(flag)
    BY DEF Next, Open, Throw, AddInside, AddOutside, Settle
  <2> QED BY <2>1, <2>2 DEF Return
<1> QED BY <1>1, Safety, PTL DEF Spec, KeepsTypes
=============================================================================
