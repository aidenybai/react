-------------------------- MODULE ModuleLoadProofs --------------------------
EXTENDS ModuleLoad, TLAPS

Inv == TypeOK /\ Exact /\ NothingIsForgotten

LEMMA Start == Init => Inv
BY DEF Init, Inv, TypeOK, Exact, NothingIsForgotten

LEMMA PreloadKeeps == ASSUME Inv, NEW id \in Module, Preload(id) PROVE Inv'
<1>1. TypeOK'
  BY DEF Preload, Inv, TypeOK, Outcome
<1>2. NothingIsForgotten'
  <2> SUFFICES ASSUME NEW other \in Module, load'[other] # "none", NEW part \in needs[other]
               PROVE  chunk'[part] # "new"
    BY DEF NothingIsForgotten, Preload
  <2>1. part \in Chunk
    BY DEF Inv, TypeOK
  <2>2. CASE other = id
    BY <2>1, <2>2 DEF Preload
  <2>3. CASE other # id
    BY <2>1, <2>3 DEF Preload, Inv, TypeOK, NothingIsForgotten
  <2> QED BY <2>2, <2>3
<1>3. Exact'
  <2> SUFFICES ASSUME NEW other \in Module, load'[other] # "none"
               PROVE  load'[other] = Outcome(chunk, other)'
    BY DEF Exact, Preload, Outcome
  <2>1. CASE other = id
    BY <2>1 DEF Preload, Inv, TypeOK, Outcome
  <2>2. CASE other # id
    <3>1. load'[other] = load[other] /\ load[other] = Outcome(chunk, other)
      BY <2>2 DEF Preload, Inv, TypeOK, Exact
    <3>2. \A part \in needs[other] : chunk'[part] = chunk[part]
      BY <2>2, <3>1 DEF Preload, Inv, TypeOK, NothingIsForgotten
    <3> QED BY <3>1, <3>2 DEF Outcome, Preload
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>2, <1>3 DEF Inv

LEMMA ArriveKeeps ==
    ASSUME Inv, NEW part \in Chunk, NEW outcome \in {"loaded", "failed"}, Arrive(part, outcome)
    PROVE  Inv'
<1>1. TypeOK'
  BY DEF Arrive, Inv, TypeOK, Outcome
<1>2. NothingIsForgotten'
  BY DEF Arrive, Inv, TypeOK, NothingIsForgotten, Outcome
<1>3. Exact'
  <2> SUFFICES ASSUME NEW id \in Module, load'[id] # "none"
               PROVE  load'[id] = Outcome(chunk, id)'
    BY DEF Exact, Arrive, Outcome
  <2>1. CASE load[id] = "waiting"
    BY <2>1 DEF Arrive, Inv, TypeOK, Outcome
  <2>2. CASE load[id] # "waiting"
    <3>1. load'[id] = load[id] /\ load[id] = Outcome(chunk, id)
      BY <2>2 DEF Arrive, Inv, TypeOK, Exact
    <3>2. \A other \in needs[id] : chunk[other] = "loaded" => chunk'[other] = "loaded"
      BY DEF Arrive, Inv, TypeOK
    <3>3. \A other \in needs[id] : chunk[other] = "failed" => chunk'[other] = "failed"
      BY DEF Arrive, Inv, TypeOK
    <3>4. \A other \in needs[id] : chunk'[other] = "failed" /\ load[id] = "ready" => FALSE
      BY <3>1, <3>2 DEF Outcome
    <3>5. load[id] = "ready" \/ load[id] = "failed"
      BY <2>2, <3>1 DEF Outcome
    <3> QED BY <3>1, <3>2, <3>3, <3>4, <3>5 DEF Outcome, Arrive
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>2, <1>3 DEF Inv

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. CASE UNCHANGED vars
  BY <1>1 DEF vars, Inv, TypeOK, Exact, NothingIsForgotten, Outcome
<1> QED BY <1>1, PreloadKeeps, ArriveKeeps DEF Next

THEOREM Safety == Spec => []Inv
BY Start, Step, PTL DEF Spec
=============================================================================
