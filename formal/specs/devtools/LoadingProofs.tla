---------------------------- MODULE LoadingProofs ----------------------------
EXTENDS Loading, TLAPS

Inv == TypeOK /\ Waits

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, Waits
<1>2. Inv /\ [Next]_vars => Inv'
  BY DEF Inv, TypeOK, Waits, Next, Show, Answer, GiveUp, vars
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Stability == Spec => Stable
<1>1. Inv /\ [Next]_vars
        => [\A load \in Loads : status[load] \in {"found", "failed"} => status'[load] = status[load]]_vars
  BY DEF Inv, TypeOK, Next, Show, Answer, GiveUp, vars
<1> QED BY <1>1, Safety, PTL DEF Spec, Stable

(* With `load \in Loads` as an assumption, tlapm uses no step at later states. *)
LEMMA Fairness ==
  ASSUME NEW load
  PROVE FairSpec /\ [](load \in Loads) => (Pending(load) ~> ~Pending(load))
<1>1. FairSpec /\ [](load \in Loads) => [][Next]_vars /\ WF_vars(GiveUp(load))
  <2>1. FairSpec /\ load \in Loads => [][Next]_vars /\ WF_vars(GiveUp(load))
    BY DEF FairSpec, Spec
  <2> QED BY <2>1, PTL
<1>2. Inv /\ load \in Loads /\ Pending(load) => ENABLED <<GiveUp(load)>>_vars
  <2> SUFFICES ASSUME Inv, load \in Loads, Pending(load) PROVE ENABLED <<GiveUp(load)>>_vars
    OBVIOUS
  <2>1. [status EXCEPT ![load] = "failed"] # status
    BY DEF Inv, TypeOK, Pending
  <2> QED BY <2>1, ExpandENABLED DEF GiveUp, vars, Pending
<1>3. Inv /\ load \in Loads /\ Pending(load) /\ <<GiveUp(load)>>_vars => ~Pending(load)'
  BY DEF Inv, TypeOK, GiveUp, Pending
<1>4. FairSpec => []Inv
  <2>1. FairSpec => Spec
    BY DEF FairSpec
  <2> QED BY <2>1, Safety, PTL
<1> QED BY <1>1, <1>2, <1>3, <1>4, PTL

THEOREM Liveness == FairSpec => Ends
<1> SUFFICES ASSUME NEW load \in Loads PROVE FairSpec => (Pending(load) ~> ~Pending(load))
  BY DEF Ends
<1>1. [](load \in Loads)
  BY PTL
<1> QED BY <1>1, Fairness
=============================================================================
