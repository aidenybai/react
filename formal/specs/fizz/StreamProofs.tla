---------------------------- MODULE StreamProofs ----------------------------
EXTENDS Stream, TreeProofs

ASSUME CountType == Count \in Nat \ {0}

LEMMA Parents == ASSUME NEW p \in Trees(Part) PROVE
    /\ Shell \in Part
    /\ \A b \in Boundary : b \in Part /\ p[b] \in Part /\ p[b] < b /\ b # Shell
    /\ \A b \in Part : b = Shell \/ b \in Boundary
  BY CountType DEF Trees, Part, Boundary, Shell

LEMMA Before == ASSUME NEW p \in Trees(Part), NEW seen, Fit(Part, p, seen)
                PROVE  \A b \in Part : seen[b] # "none" => seen[Shell] = "content"
  BY CountType, NothingBeforeTheShell DEF Part

LEMMA All == ASSUME NEW p \in Trees(Part), NEW seen, Fit(Part, p, seen), seen[Shell] = "content",
                    \A b \in Part : seen[b] \in {"none", "content"}
             PROVE  \A b \in Part : seen[b] = "content"
  BY CountType, AllOrNothing DEF Part

Inv ==
    /\ TypeOK
    /\ Fit(Part, parent, shown)
    /\ ShellComesFirst
    /\ ParentComesFirst
    /\ ShowsWhatIsReady
    /\ HasAReason
    /\ EndsWhole
    /\ ended => shown[Shell] = "content"

LEMMA InitInv == Init => Inv
<1> SUFFICES ASSUME Init PROVE Inv
  OBVIOUS
<1>1. TypeOK
  BY DEF Init, TypeOK, Data, Calls, Shown
<1>2. \A b \in Boundary : b \in Part /\ parent[b] \in Part
  BY <1>1, Parents DEF TypeOK
<1>3. Fit(Part, parent, shown)
  BY <1>1, <1>2, Parents DEF Init, TypeOK, Fit, Boundary
<1> QED BY <1>1, <1>2, <1>3 DEF Init, Inv, ShellComesFirst, ParentComesFirst, ShowsWhatIsReady,
      HasAReason, EndsWhole

(* What a step does to the data: a part that isn't waiting keeps what it has. *)
Settles ==
    /\ data' \in [Part -> Data]
    /\ aborted' \in BOOLEAN
    /\ aborted => aborted'
    /\ \A b \in Part : data[b] # "waiting" => data'[b] = data[b]

LEMMA NextSettles == ASSUME TypeOK, Next PROVE Settles
<1>1. ASSUME NEW b \in Part, NEW result \in {"ready", "failed"}, Settle(b, result) PROVE Settles
  BY <1>1 DEF Settle, Settles, TypeOK, Data
<1>2. CASE Abort
  BY <1>2 DEF Abort, Settles, TypeOK
<1>3. CASE Wait
  BY <1>3 DEF Wait, Settles, TypeOK
<1> QED BY <1>1, <1>2, <1>3, Parents DEF Next, TypeOK

LEMMA WorkInv == ASSUME Inv, Settles, parent' = parent, Work PROVE Inv'
<1>1. TypeOK'
  BY DEF Inv, TypeOK, Settles, Work
<1>2. Fit(Part, parent, shown)'
  BY DEF Work, Fits, Boundary, Fit
<1>3. \A b \in Part : shown'[b] # "none" => shown'[Shell] = "content"
  BY <1>1, <1>2, Before DEF TypeOK, Fit, Boundary
<1>4. ShellComesFirst'
  BY <1>3 DEF ShellComesFirst, Work
<1>5. ParentComesFirst'
  BY DEF ParentComesFirst, Work, Fits, Boundary
<1>6. ShowsWhatIsReady'
  BY DEF ShowsWhatIsReady, Work, Fits, Boundary
<1>7. HasAReason'
  BY Parents DEF HasAReason, Work, Fits, Boundary, Inv, TypeOK
<1>8. EndsWhole' /\ (ended' => shown'[Shell] = "content")
  BY Parents DEF EndsWhole, Work, Inv, TypeOK
<1> QED BY <1>1, <1>2, <1>4, <1>5, <1>6, <1>7, <1>8 DEF Inv

LEMMA RestInv == ASSUME Inv, Settles, parent' = parent, Rest PROVE Inv'
  BY Parents DEF Inv, TypeOK, Settles, Rest, Fit, Boundary, ShellComesFirst, ParentComesFirst,
      ShowsWhatIsReady, HasAReason, EndsWhole

LEMMA NextInv == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. CASE Next
  BY <1>1, NextSettles, WorkInv, RestInv DEF Next, Inv
<1>2. CASE UNCHANGED vars
  BY <1>2 DEF vars, Inv, TypeOK, Fit, Boundary, ShellComesFirst, ParentComesFirst, ShowsWhatIsReady,
      HasAReason, EndsWhole
<1> QED BY <1>1, <1>2

LEMMA InvEndsWithAll == Inv => EndsWithAll
<1> SUFFICES ASSUME Inv, ended, ~aborted, \A b \in Part : data[b] # "failed"
             PROVE  \A b \in Part : shown[b] = "content"
  BY DEF EndsWithAll
<1>1. \A b \in Part : shown[b] \in {"none", "content"}
  BY DEF Inv, TypeOK, Shown, HasAReason, EndsWhole
<1> QED BY <1>1, All DEF Inv, TypeOK

THEOREM Safety ==
    Spec => [](TypeOK /\ ShellComesFirst /\ ParentComesFirst /\ ShowsWhatIsReady /\ HasAReason
                 /\ EndsWhole /\ EndsWithAll)
<1>1. Inv => TypeOK /\ ShellComesFirst /\ ParentComesFirst /\ ShowsWhatIsReady /\ HasAReason
               /\ EndsWhole /\ EndsWithAll
  BY InvEndsWithAll DEF Inv
<1> QED BY <1>1, InitInv, NextInv, PTL DEF Spec

THEOREM Final == Spec => NeverTakesBack
<1>1. ASSUME Inv, [Next]_vars
      PROVE  [Follows(Part, shown, shown') /\ (ended => shown' = shown /\ ended')]_vars
  BY <1>1 DEF Next, Work, Rest, Follows, vars
<1> QED BY <1>1, InitInv, NextInv, PTL DEF Spec, NeverTakesBack
=============================================================================
