----------------------------- MODULE ActProofs -----------------------------
EXTENDS Act, TLAPS

Inv == TypeOK /\ InOrder /\ LeavesNothing

LEMMA FromIsSeq ==
    ASSUME NEW first \in Nat, NEW last \in Nat, first <= last
    PROVE  /\ From(first, last) \in Seq(Nat)
           /\ Len(From(first, last)) = last - first
           /\ \A n \in 1..(last - first) : From(first, last)[n] = first + n
<1>1. last - first \in Nat /\ \A n \in 1..(last - first) : first + n \in Nat
  OBVIOUS
<1> QED BY <1>1 DEF From

LEMMA FlushInv ==
    ASSUME NEW last \in Nat, NEW made \in Nat, last <= made, Flush(last, made)
    PROVE  /\ queue' \in Seq(Nat) /\ ran' \in Seq(Nat) /\ InOrder'
           /\ last = made => queue' = <<>>
<1>1. 0 \in Nat /\ 0 <= last /\ last - 0 = last
  OBVIOUS
<1>2. /\ ran' \in Seq(Nat) /\ Len(ran') = last /\ \A n \in 1..last : ran'[n] = n
      /\ queue' \in Seq(Nat) /\ Len(queue') = made - last
      /\ \A n \in 1..(made - last) : queue'[n] = last + n
  BY <1>1, FromIsSeq DEF Flush
<1> QED BY <1>2 DEF InOrder

LEMMA AppendsInv ==
    ASSUME TypeOK, InOrder, NEW made \in Nat, Made <= made, queue' = From(Len(ran), made), ran' = ran
    PROVE  queue' \in Seq(Nat) /\ InOrder'
<1>1. Len(ran) \in Nat /\ Len(queue) \in Nat /\ Len(ran) <= made
  BY DEF TypeOK, Made
<1> QED BY <1>1, FromIsSeq DEF InOrder

LEMMA NextInv == ASSUME Inv, Next PROVE Inv'
<1>0. Len(ran) \in Nat /\ Len(queue) \in Nat /\ Made \in Nat /\ Limit \in Nat
  BY Types DEF Inv, TypeOK, Made
<1>1. CASE Schedule
  <2>1. Made + 1 \in Nat /\ Made <= Made + 1
    BY <1>0
  <2>2. queue' \in Seq(Nat) /\ InOrder'
    BY <1>1, <2>1, AppendsInv DEF Schedule, Inv
  <2> QED BY <1>1, <2>2 DEF Schedule, Inv, TypeOK, LeavesNothing
<1>2. CASE Open
  BY <1>2 DEF Open, Inv, TypeOK, LeavesNothing, InOrder
<1>3. CASE CloseNested
  BY <1>3 DEF CloseNested, Inv, TypeOK, LeavesNothing, InOrder
<1>4. ASSUME SomeFlush PROVE queue' \in Seq(Nat) /\ ran' \in Seq(Nat) /\ InOrder'
  <2>1. PICK last \in Len(ran)..Limit : \E made \in last..Limit : Flush(last, made)
    BY <1>4 DEF SomeFlush
  <2>2. PICK made \in last..Limit : Flush(last, made)
    BY <2>1
  <2>3. last \in Nat /\ made \in Nat /\ last <= made
    BY <1>0
  <2> QED BY <2>2, <2>3, FlushInv
<1>5. CASE CloseOutermost
  BY <1>4, <1>5 DEF CloseOutermost, Inv, TypeOK, LeavesNothing
<1>6. CASE Continue
  <2>1. CASE queue # <<>> /\ SomeFlush /\ UNCHANGED <<scopes, phase, installed, done>>
    BY <1>4, <1>6, <2>1 DEF Continue, Inv, TypeOK, LeavesNothing
  <2>2. CASE /\ queue = <<>> /\ phase' = "idle" /\ installed' = FALSE /\ done' = done + 1
             /\ UNCHANGED <<scopes, queue, ran>>
    BY <1>6, <2>2 DEF Continue, Inv, TypeOK, LeavesNothing, InOrder
  <2> QED BY <1>6, <2>1, <2>2 DEF Continue
<1>7. ASSUME NEW count \in 0..Limit, SyncNested(count) PROVE Inv'
  <2>1. Made + count \in Nat /\ Made <= Made + count
    BY <1>0
  <2>2. queue' \in Seq(Nat) /\ InOrder'
    BY <1>7, <2>1, AppendsInv DEF SyncNested, Inv
  <2> QED BY <1>7, <2>2 DEF SyncNested, Inv, TypeOK, LeavesNothing
<1>8. ASSUME NEW count \in 0..Limit, NEW made \in 0..Limit, SyncOutermost(count, made) PROVE Inv'
  <2>1. made \in Nat /\ made <= made
    BY <1>0
  <2>2. queue' \in Seq(Nat) /\ ran' \in Seq(Nat) /\ InOrder' /\ queue' = <<>>
    BY <1>8, <2>1, FlushInv DEF SyncOutermost
  <2> QED BY <1>8, <2>2 DEF SyncOutermost, Inv, TypeOK, LeavesNothing
<1> QED BY <1>1, <1>2, <1>3, <1>5, <1>6, <1>7, <1>8 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, InOrder, LeavesNothing
<1>2. Inv /\ UNCHANGED vars => Inv'
  BY DEF vars, Inv, TypeOK, InOrder, LeavesNothing
<1> QED BY <1>1, <1>2, NextInv, PTL DEF Spec

THEOREM Waits == Spec => WaitsForOutermost
<1>1. Inv /\ [Next]_vars => [scopes > 0 /\ scopes' > 0 => ran' = ran]_vars
  <2> SUFFICES ASSUME Inv, Next, scopes > 0, scopes' > 0 PROVE ran' = ran
    BY DEF vars
  <2> QED BY DEF Next, Schedule, Open, CloseNested, CloseOutermost, Continue, SyncNested,
                 SyncOutermost, Inv, TypeOK, LeavesNothing
<1> QED BY <1>1, Safety, PTL DEF Spec, WaitsForOutermost
=============================================================================
