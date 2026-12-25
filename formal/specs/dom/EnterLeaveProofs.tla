-------------------------- MODULE EnterLeaveProofs --------------------------
EXTENDS EnterLeave, TLAPS

ASSUME ConstantTypes == Limit \in Nat

Inv == TypeOK /\ IsWayToPointer

LEMMA PathType ==
    ASSUME NEW element \in 0..6
    PROVE /\ Path[element] \in Seq(1..6)
          /\ Len(Path[element]) \in 0..4
          /\ \A i, j \in 1..Len(Path[element]) :
                 Path[element][i] = Path[element][j] => i = j
<1>1. CASE element = 0
  BY <1>1 DEF Path
<1>2. CASE element = 1
  BY <1>2 DEF Path
<1>3. CASE element = 2
  BY <1>3 DEF Path
<1>4. CASE element = 3
  BY <1>4 DEF Path
<1>5. CASE element = 4
  BY <1>5 DEF Path
<1>6. CASE element = 5
  BY <1>6 DEF Path
<1>7. CASE element = 6
  BY <1>7 DEF Path
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5, <1>6, <1>7

LEMMA CommonType ==
    ASSUME NEW from \in Seq(1..6), NEW to \in Seq(1..6)
    PROVE /\ Common(from, to) \in 0..4
          /\ \A i \in 1..Common(from, to) :
                 i <= Len(from) /\ i <= Len(to) /\ from[i] = to[i]
  BY DEF Common

(* The part that stays and the part that is entered make the new way. *)
LEMMA Joins ==
    ASSUME NEW from \in Seq(1..6), NEW to \in Seq(1..6), NEW common \in Nat,
           common <= Len(from), common <= Len(to),
           \A i \in 1..common : from[i] = to[i]
    PROVE SubSeq(from, 1, common) \o SubSeq(to, common + 1, Len(to)) = to
<1> DEFINE stays == SubSeq(from, 1, common)
           enters == SubSeq(to, common + 1, Len(to))
<1>1. stays \in Seq(1..6) /\ Len(stays) = common /\ \A i \in 1..common : stays[i] = from[i]
  OBVIOUS
<1>2. /\ enters \in Seq(1..6)
      /\ Len(enters) = Len(to) - common
      /\ \A i \in 1..(Len(to) - common) : enters[i] = to[common + i]
  OBVIOUS
<1> HIDE DEF stays, enters
<1>3. stays \o enters \in Seq(1..6) /\ Len(stays \o enters) = Len(to)
  BY <1>1, <1>2
<1>4. ASSUME NEW i \in 1..Len(to) PROVE (stays \o enters)[i] = to[i]
  <2>1. CASE i <= common
    BY <2>1, <1>1, <1>2
  <2>2. CASE i > common
    <3>1. i - common \in 1..(Len(to) - common) /\ common + (i - common) = i
      BY <2>2
    <3>2. (stays \o enters)[i] = enters[i - common]
      BY <2>2, <1>1, <1>2
    <3> QED BY <3>1, <3>2, <1>2
  <2> QED BY <2>1, <2>2
<1>5. stays \o enters = to
  BY <1>3, <1>4
<1> QED BY <1>5 DEF stays, enters

THEOREM Safety == Spec => [](Inv /\ EntersOnce)
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Inv, TypeOK, IsWayToPointer, Path
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW to \in 0..6, Move(to) PROVE Inv'
    <3> DEFINE from == Path[pointer]
               common == Common(from, Path[to])
    <3>1. from \in Seq(1..6) /\ Path[to] \in Seq(1..6)
      BY PathType DEF Inv, TypeOK
    <3>2. /\ common \in Nat /\ common <= Len(from) /\ common <= Len(Path[to])
          /\ \A i \in 1..common : from[i] = Path[to][i]
      BY <3>1, CommonType
    <3>3. open' = SubSeq(from, 1, common) \o SubSeq(Path[to], common + 1, Len(Path[to]))
      BY <2>1 DEF Move, Inv, IsWayToPointer
    <3> HIDE DEF from, common
    <3>4. open' = Path[to]
      BY <3>1, <3>2, <3>3, Joins
    <3> QED BY <2>1, <3>1, <3>4, ConstantTypes DEF Move, Inv, TypeOK, IsWayToPointer
  <2>2. CASE UNCHANGED vars
    BY <2>2 DEF vars, Inv, TypeOK, IsWayToPointer
  <2> QED BY <2>1, <2>2 DEF Next
<1>3. Inv => EntersOnce
  BY PathType DEF Inv, TypeOK, IsWayToPointer, EntersOnce
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Spec
=============================================================================
