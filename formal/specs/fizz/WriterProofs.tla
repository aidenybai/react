---------------------------- MODULE WriterProofs ----------------------------
EXTENDS Writer, TLAPS

ASSUME Sizes == Views \subseteq Nat \ {0} /\ Chunks \subseteq Nat

Inv == TypeOK /\ FitsInView

LEMMA JoinsNone == ASSUME NEW from \in Nat PROVE Joins(<<>>, from, from)
  BY DEF Joins

LEMMA JoinsOne ==
    ASSUME NEW from \in Nat, NEW to \in Nat, from < to
    PROVE  Joins(<<<<from + 1, to>>>>, from, to)
<1> DEFINE list == <<<<from + 1, to>>>>
<1>1. Len(list) = 1 /\ list[1] = <<from + 1, to>> /\ list # <<>>
  OBVIOUS
<1>2. \A i \in 1..1 : i = 1
  OBVIOUS
<1>3. 1..(1 - 1) = {}
  OBVIOUS
<1> HIDE DEF list
<1>4. Joins(list, from, to)
  BY <1>1, <1>2, <1>3 DEF Joins
<1> QED BY <1>4 DEF list

LEMMA JoinsTwo ==
    ASSUME NEW from \in Nat, NEW middle \in Nat, NEW to \in Nat, from < middle, middle < to
    PROVE  Joins(<<<<from + 1, middle>>, <<middle + 1, to>>>>, from, to)
<1> DEFINE list == <<<<from + 1, middle>>, <<middle + 1, to>>>>
<1>1. Len(list) = 2 /\ list[1] = <<from + 1, middle>> /\ list[2] = <<middle + 1, to>> /\ list # <<>>
  OBVIOUS
<1>2. \A i \in 1..2 : i = 1 \/ i = 2
  OBVIOUS
<1>3. \A i \in 1..(2 - 1) : i = 1
  OBVIOUS
<1> HIDE DEF list
<1>4. Joins(list, from, to)
  BY <1>1, <1>2, <1>3 DEF Joins
<1> QED BY <1>4 DEF list

LEMMA InitInv == Init => Inv
  BY Sizes DEF Init, Inv, TypeOK, FitsInView

LEMMA NextInv == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE Sizes DEF Inv, TypeOK, FitsInView
<1>1. ASSUME NEW size \in Chunks, Write(size), view' = view PROVE Inv'
  <2> size \in Nat
    OBVIOUS
  <2>1. CASE WriteSmall(size)
    BY <1>1, <2>1 DEF WriteSmall
  <2>2. CASE WriteLarge(size)
    BY <1>1, <2>2 DEF WriteLarge
  <2>3. ASSUME NEW first \in given..(given + size), WriteString(size, first) PROVE Inv'
    BY <1>1, <2>3 DEF WriteString
  <2> QED BY <1>1, <2>1, <2>2, <2>3 DEF Write
<1>2. ASSUME Complete, view' = view PROVE Inv'
  BY <1>2 DEF Complete
<1>3. CASE UNCHANGED vars
  BY <1>3 DEF vars
<1> QED BY <1>1, <1>2, <1>3 DEF Next

THEOREM Safety == Spec => [](TypeOK /\ FitsInView)
<1>1. Inv => TypeOK /\ FitsInView
  BY DEF Inv
<1> QED BY <1>1, InitInv, NextInv, PTL DEF Spec

LEMMA StepJoins == ASSUME Inv, Next PROVE Joins(writes', sent, sent')
<1> given \in Nat /\ sent \in Nat /\ sent <= given /\ given - sent <= view /\ view \in Nat \ {0}
  BY Sizes DEF Inv, TypeOK, FitsInView
<1>1. ASSUME NEW size \in Chunks, Write(size) PROVE Joins(writes', sent, sent')
  <2> size \in Nat
    BY Sizes
  <2>1. CASE WriteSmall(size)
    <3>1. CASE sent' = sent /\ writes' = <<>>
      BY <3>1, JoinsNone
    <3>2. CASE sent' = sent + view /\ writes' = <<<<sent + 1, sent + view>>>>
      BY <3>2, JoinsOne
    <3> QED BY <2>1, <3>1, <3>2 DEF WriteSmall
  <2>2. CASE WriteLarge(size)
    <3>1. sent' = given + size /\ size > 0
      BY <2>2 DEF WriteLarge
    <3>2. CASE given = sent
      <4>1. writes' = <<<<sent + 1, sent + size>>>>
        BY <2>2, <3>2 DEF WriteLarge
      <4> QED BY <3>1, <3>2, <4>1, JoinsOne
    <3>3. CASE given # sent
      <4>1. writes' = <<<<sent + 1, given>>, <<given + 1, given + size>>>>
        BY <2>2, <3>3 DEF WriteLarge
      <4> QED BY <3>1, <3>3, <4>1, JoinsTwo
    <3> QED BY <3>2, <3>3
  <2>3. ASSUME NEW first \in given..(given + size), WriteString(size, first)
        PROVE  Joins(writes', sent, sent')
    BY <2>3, JoinsOne DEF WriteString
  <2> QED BY <1>1, <2>1, <2>2, <2>3 DEF Write
<1>2. CASE Complete
  <2>1. CASE given = sent
    BY <1>2, <2>1, JoinsNone DEF Complete
  <2>2. CASE given # sent
    BY <1>2, <2>2, JoinsOne DEF Complete
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>2 DEF Next

THEOREM Order == Spec => SendsInOrder
<1>1. Inv /\ [Next]_vars => [Joins(writes', sent, sent')]_vars
  BY StepJoins
<1> QED BY <1>1, InitInv, NextInv, PTL DEF Spec, SendsInOrder

THEOREM Whole == Spec => CompletesAll
<1>1. [Complete => sent' = given']_vars
  BY DEF Complete
<1> QED BY <1>1, PTL DEF CompletesAll
=============================================================================
