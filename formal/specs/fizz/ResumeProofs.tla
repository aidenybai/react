---------------------------- MODULE ResumeProofs ----------------------------
EXTENDS Resume, TreeProofs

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
    /\ ShowsWhatIsReady
    /\ HasAReason
    /\ BreaksWhole
    /\ EndsWhole
    /\ LeavesTheRest
    /\ stage = "prerender" => ~ended

LEMMA InitInv == Init => Inv
<1> SUFFICES ASSUME Init PROVE Inv
  OBVIOUS
<1>1. TypeOK
  BY DEF Init, TypeOK, Data, Shown, Stages
<1>2. Fit(Part, parent, shown)
  BY <1>1, Parents DEF Init, TypeOK, Fit, Boundary
<1> QED BY <1>1, <1>2 DEF Init, Inv, ShellComesFirst, ShowsWhatIsReady, HasAReason, BreaksWhole,
      EndsWhole, LeavesTheRest

(* What a render that runs does to the data: a part that isn't waiting keeps what it has. *)
Settles ==
    /\ data' \in [Part -> Data]
    /\ aborted' \in BOOLEAN
    /\ aborted => aborted'
    /\ \A b \in Part : data[b] # "waiting" => data'[b] = data[b]

LEMMA RunSettles == ASSUME TypeOK, Settle \/ Abort \/ Wait PROVE Settles
<1>1. CASE Settle
  BY <1>1 DEF Settle, Settles, TypeOK, Data
<1>2. CASE Abort
  BY <1>2 DEF Abort, Settles, TypeOK
<1>3. CASE Wait
  BY <1>3 DEF Wait, Settles, TypeOK
<1> QED BY <1>1, <1>2, <1>3

LEMMA RunInv == ASSUME Inv, Run, parent' = parent PROVE Inv'
<1>1. Settles /\ stage' = stage /\ stage # "prelude"
  BY RunSettles DEF Run, Inv
<1>2. parent \in Trees(Part) /\ parent' \in Trees(Part) /\ Shell \in Part
  BY Parents DEF Inv, TypeOK
<1>3. CASE Write
  <2>1. TypeOK'
    BY <1>1, <1>2, <1>3 DEF Write, Run, Settles, Inv, TypeOK
  <2>2. Fit(Part, parent, shown)'
    BY <1>3 DEF Write, Fits, Boundary, Fit
  <2>3. ShellComesFirst'
    BY <1>2, <2>2, Before DEF ShellComesFirst
  <2>4. ShowsWhatIsReady'
    BY <1>3 DEF Write, Fits, Boundary, ShowsWhatIsReady
  <2>5. HasAReason'
    BY <1>1, <1>2, <1>3, Parents DEF Write, Fits, Boundary, HasAReason
  <2> QED BY <1>1, <1>3, <2>1, <2>2, <2>3, <2>4, <2>5
        DEF Inv, Write, BreaksWhole, EndsWhole, LeavesTheRest
<1>4. CASE UNCHANGED <<shown, ended>>
  <2>1. TypeOK' /\ Fit(Part, parent, shown)' /\ ShellComesFirst' /\ EndsWhole' /\ LeavesTheRest'
    BY <1>1, <1>2, <1>4 DEF Run, Settles, Inv, TypeOK, Fit, Boundary, ShellComesFirst, EndsWhole, Whole,
        LeavesTheRest
  <2>2. ShowsWhatIsReady' /\ HasAReason'
    BY <1>1, <1>4 DEF Settles, Inv, ShowsWhatIsReady, HasAReason
  <2>3. BreaksWhole'
    <3> SUFFICES ASSUME broken' PROVE BreaksWhole'
      BY DEF BreaksWhole
    <3>1. CASE broken
      BY <1>1, <1>2, <1>4, <3>1 DEF Settles, Inv, BreaksWhole
    <3>2. CASE MayBreak
      BY <1>1, <1>2, <1>4, <3>2 DEF MayBreak, Inv, BreaksWhole, ShellComesFirst, EndsWhole, Whole
    <3> QED BY <3>1, <3>2 DEF Run
  <2> QED BY <1>1, <1>4, <2>1, <2>2, <2>3 DEF Inv
<1> QED BY <1>3, <1>4 DEF Run

LEMMA TakeInv == ASSUME Inv, Take, parent' = parent PROVE Inv'
<1>1. parent \in Trees(Part) /\ parent' \in Trees(Part) /\ Shell \in Part /\ \A b \in Part : b = Shell \/ b \in Boundary
  BY Parents DEF Inv, TypeOK
<1>2. TypeOK'
  BY <1>1 DEF Take, Inv, TypeOK, Stages, Whole
<1>3. Fit(Part, parent, shown)'
  BY DEF Take, Fits, Boundary, Fit
<1>4. ShellComesFirst'
  BY <1>1, <1>3, Before DEF ShellComesFirst
<1>5. ShowsWhatIsReady' /\ HasAReason'
  BY <1>1 DEF Take, Fits, Boundary, ShowsWhatIsReady, HasAReason
<1>6. LeavesTheRest'
  BY <1>1, <1>3 DEF Take, LeavesTheRest, Whole, Fit, Boundary, Boundary, Part
<1> QED BY <1>2, <1>3, <1>4, <1>5, <1>6 DEF Inv, Take, BreaksWhole, EndsWhole

LEMMA GoOnInv == ASSUME Inv, GoOn, parent' = parent PROVE Inv'
  BY DEF GoOn, Inv, TypeOK, Stages, Fit, Boundary, ShellComesFirst, ShowsWhatIsReady, HasAReason,
      BreaksWhole, EndsWhole, Whole, LeavesTheRest

LEMMA NextInv == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. CASE Next
  BY <1>1, RunInv, TakeInv, GoOnInv DEF Next
<1>2. CASE UNCHANGED vars
  BY <1>2 DEF vars, Inv, TypeOK, Fit, Boundary, ShellComesFirst, ShowsWhatIsReady, HasAReason,
      BreaksWhole, EndsWhole, Whole, LeavesTheRest
<1> QED BY <1>1, <1>2

LEMMA InvEndsWithAll == Inv => EndsWithAll
<1> SUFFICES ASSUME Inv, ended, ~(stage = "request" /\ aborted), \A b \in Part : data[b] # "failed"
             PROVE  \A b \in Part : shown[b] = "content"
  BY DEF EndsWithAll
<1>1. \A b \in Part : shown[b] \in {"none", "content"}
  BY Parents DEF Inv, TypeOK, Shown, HasAReason, EndsWhole, Whole
<1> QED BY <1>1, All DEF Inv, TypeOK, EndsWhole, Whole

THEOREM Safety ==
    Spec => [](TypeOK /\ ShellComesFirst /\ ParentComesFirst /\ ShowsWhatIsReady /\ HasAReason
                 /\ BreaksWhole /\ EndsWhole /\ LeavesTheRest /\ EndsWithAll)
<1>1. Inv => TypeOK /\ ShellComesFirst /\ ParentComesFirst /\ ShowsWhatIsReady /\ HasAReason
               /\ BreaksWhole /\ EndsWhole /\ LeavesTheRest /\ EndsWithAll
  BY InvEndsWithAll DEF Inv, Fit, Boundary, ParentComesFirst
<1> QED BY <1>1, InitInv, NextInv, PTL DEF Spec

THEOREM Final == Spec => NeverTakesBack
<1>1. ASSUME Inv, [Next]_vars
      PROVE  [Follows(Part, shown, shown') /\ (ended => shown' = shown /\ ended')]_vars
  <2>1. ASSUME Take, ended PROVE FALSE
    BY <2>1, <1>1 DEF Inv, Take
  <2> QED BY <1>1, <2>1 DEF Next, Run, Write, Take, GoOn, Follows, vars
<1> QED BY <1>1, InitInv, NextInv, PTL DEF Spec, NeverTakesBack
=============================================================================
