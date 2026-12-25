---------------------------- MODULE StyledProofs ----------------------------
(* For any boundaries and any sheets that they share. *)
EXTENDS Styled, TLAPS

(* What a boundary waits for or waited for is what it needs. The rest was there before. *)
WaitsForTheRest ==
    \A b \in Boundary :
        /\ waits[b] \subseteq needs[b]
        /\ b \in received => \A s \in needs[b] \ waits[b] : sheet[s] \in Results

Inv ==
    /\ TypeOK /\ InsertsTheSheets /\ WaitsForTheRest /\ FailsAsItShould /\ TellsReact
    /\ \A b \in Boundary : view[b] # "fallback" => b \in received

(* A step of the browser keeps the results, and gives new waits only to a boundary that comes. *)
Goes ==
    /\ needs' = needs
    /\ sheet' \in [Sheet -> States]
    /\ received \subseteq received' /\ received' \in SUBSET Boundary
    /\ hydrated \subseteq hydrated' /\ hydrated' \in SUBSET Boundary
    /\ removed' \in SUBSET Boundary
    /\ waits' \in [Boundary -> SUBSET Sheet]
    /\ \A s \in Sheet : sheet[s] \in Results => sheet'[s] = sheet[s]
    /\ \A s \in Sheet : sheet[s] # "missing" => sheet'[s] # "missing"
    /\ \A b \in received : waits'[b] = waits[b]

LEMMA NextGoes ==
    ASSUME Inv, Next PROVE Goes /\ InsertsTheSheets' /\ WaitsForTheRest'
<1> USE DEF Inv, TypeOK, States, Results
<1>1. ASSUME NEW b \in Boundary, Receive(b), needs' = needs
      PROVE  Goes /\ InsertsTheSheets' /\ WaitsForTheRest'
  <2>1. Goes
    BY <1>1 DEF Receive, Goes
  <2>2. InsertsTheSheets'
    BY <1>1 DEF Receive, InsertsTheSheets
  <2>3. WaitsForTheRest'
    BY <1>1 DEF Receive, WaitsForTheRest
  <2> QED BY <2>1, <2>2, <2>3
<1>2. ASSUME NEW s \in Sheet, NEW result \in Results, Settle(s, result), needs' = needs
      PROVE  Goes /\ InsertsTheSheets' /\ WaitsForTheRest'
  BY <1>2 DEF Settle, Goes, InsertsTheSheets, WaitsForTheRest
<1>3. ASSUME NEW b \in Boundary, Hydrate(b) \/ Remove(b) \/ Wait, needs' = needs
      PROVE  Goes /\ InsertsTheSheets' /\ WaitsForTheRest'
  BY <1>3 DEF Hydrate, Remove, Wait, Goes, InsertsTheSheets, WaitsForTheRest
<1>4. ASSUME Wait, needs' = needs
      PROVE  Goes /\ InsertsTheSheets' /\ WaitsForTheRest'
  BY <1>4 DEF Wait, Goes, InsertsTheSheets, WaitsForTheRest
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF Next

LEMMA InitInv == Init => Inv
  BY DEF Init, Inv, TypeOK, InsertsTheSheets, WaitsForTheRest, FailsAsItShould, TellsReact,
      States, Views

LEMMA NextInv == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. CASE Next
  <2>1. Goes /\ InsertsTheSheets' /\ WaitsForTheRest'
    BY <1>1, NextGoes
  <2>2. TypeOK'
    BY <1>1, <2>1 DEF Next, Goes, Inv, TypeOK
  <2>3. ASSUME NEW b \in Boundary
        PROVE  /\ view'[b] = "client" => \E s \in waits'[b] : sheet'[s] = "failed"
               /\ view'[b] = "content" => \A s \in waits'[b] : sheet'[s] = "loaded"
               /\ view'[b] # "fallback" => b \in received'
               /\ told'[b] = 1 => b \in hydrated' /\ view'[b] # "fallback"
    <3>1. React(b)
      BY <1>1 DEF Next
    <3>2. CASE view'[b] = view[b]
      BY <2>1, <3>1, <3>2 DEF React, Goes, Inv, TypeOK, FailsAsItShould, TellsReact, Results
    <3>3. CASE view'[b] # view[b]
      BY <2>1, <3>1, <3>3 DEF React, Goes, Inv, TypeOK, TellsReact
    <3> QED BY <3>2, <3>3
  <2> QED BY <2>1, <2>2, <2>3 DEF Inv, FailsAsItShould, TellsReact
<1>2. CASE UNCHANGED vars
  BY <1>2 DEF vars, Inv, TypeOK, InsertsTheSheets, WaitsForTheRest, FailsAsItShould, TellsReact
<1> QED BY <1>1, <1>2

THEOREM Safety ==
    Spec => [](TypeOK /\ InsertsTheSheets /\ NeverShowsUnstyled /\ FailsAsItShould /\ TellsReact)
<1>1. Inv => TypeOK /\ InsertsTheSheets /\ NeverShowsUnstyled /\ FailsAsItShould /\ TellsReact
  BY DEF Inv, NeverShowsUnstyled, WaitsForTheRest, FailsAsItShould, Results
<1> QED BY <1>1, InitInv, NextInv, PTL DEF Spec

THEOREM Final == Spec => IsFinal
<1>1. ASSUME Inv, [Next]_vars
      PROVE  [\A b \in Boundary : view[b] # "fallback" \/ b \in removed => view'[b] = view[b]]_vars
  <2>1. CASE Next
    <3>1. removed \subseteq removed'
      BY <2>1 DEF Next, Receive, Settle, Hydrate, Remove, Wait
    <3> QED BY <2>1, <3>1 DEF Next, React
  <2>2. CASE UNCHANGED vars
    BY <2>2 DEF vars
  <2> QED BY <1>1, <2>1, <2>2
<1> QED BY <1>1, InitInv, NextInv, PTL DEF Spec, IsFinal
=============================================================================
