---------------------------- MODULE ProfilerProofs ----------------------------
EXTENDS Profiler, TLAPS

ASSUME ConstantTypes == Limit \in Nat

Inv == TypeOK /\ Current /\ Whole /\ Phases

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes DEF Inv, TypeOK, Current, Whole, Phases
<1>1. Init => Inv
  BY DEF Init
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW next \in Pages \cup {"empty"}, Commit(next) PROVE Inv'
    BY <2>1 DEF Commit
  <2>2. CASE Start BY <2>2 DEF Start
  <2>3. CASE Begin BY <2>3 DEF Begin
  <2>4. CASE Stop BY <2>4 DEF Stop
  <2>5. CASE End BY <2>5 DEF End
  <2>6. CASE Arrive BY <2>6 DEF Arrive
  <2>7. CASE UNCHANGED vars BY <2>7 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6, <2>7 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

(* The data of a recording doesn't change on the way. *)
THEOREM Kept == Spec => [][waiting /\ ~recording => log' = log]_vars
<1>1. Inv /\ [Next]_vars => [waiting /\ ~recording => log' = log]_vars
  BY DEF Inv, Phases, Next, Commit, Start, Begin, Stop, End, Arrive, vars
<1> QED BY <1>1, Safety, PTL DEF Spec

THEOREM Liveness == Spec => Arrives
<1>1. Inv /\ waiting /\ [Next]_vars => waiting' \/ ~waiting'
  OBVIOUS
<1>2. Inv /\ waiting /\ recording => ENABLED <<End>>_vars
  BY ExpandENABLED DEF Inv, Phases, End, vars
<1>3. Inv /\ waiting /\ ~recording => ENABLED <<Arrive>>_vars
  BY ExpandENABLED DEF Inv, Arrive, vars
<1>4. Inv /\ waiting /\ recording /\ [Next]_vars => (waiting /\ recording)' \/ (waiting /\ ~recording)'
  BY DEF Inv, Phases, Next, Commit, Start, Begin, Stop, End, Arrive, vars
<1>5. Inv /\ waiting /\ recording /\ <<End>>_vars => (waiting /\ ~recording)'
  BY DEF End
<1>6. Inv /\ waiting /\ ~recording /\ [Next]_vars => (waiting /\ ~recording)' \/ (~waiting)'
  BY DEF Inv, Phases, Next, Commit, Start, Begin, Stop, End, Arrive, vars
<1>7. Inv /\ waiting /\ ~recording /\ <<Arrive>>_vars => (~waiting)'
  BY DEF Arrive
<1> QED BY <1>2, <1>3, <1>4, <1>5, <1>6, <1>7, Safety, PTL DEF Spec, Arrives
=============================================================================
