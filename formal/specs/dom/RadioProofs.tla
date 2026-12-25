---------------------------- MODULE RadioProofs -----------------------------
EXTENDS Radio, TLAPS

ASSUME ConstantTypes == Count \in Nat \ {0}

Inv == TypeOK /\ ShowsChoice

THEOREM Safety == Spec => [](Inv /\ NeverTwo)
<1>1. Init => Inv
  BY ConstantTypes DEF Init, Buttons, Inv, TypeOK, ShowsChoice
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE ConstantTypes DEF Inv, TypeOK, ShowsChoice
  <2>1. ASSUME NEW button \in Buttons, NEW isAccepted \in BOOLEAN, Click(button, isAccepted)
        PROVE Inv'
    BY <2>1 DEF Click
  <2>2. ASSUME NEW button \in Buttons \cup {0}, Choose(button) PROVE Inv'
    BY <2>2 DEF Choose
  <2>3. ASSUME NEW button \in Buttons, Toggle(button) PROVE Inv'
    BY <2>3 DEF Toggle
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1>3. Inv => NeverTwo
  BY DEF Inv, ShowsChoice, NeverTwo
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Spec

THEOREM Tells == Spec => TellsOtherChoices
<1>1. [Next]_vars
          => [told' = 1 => \E button \in mounted \ {choice}, isAccepted \in BOOLEAN :
                              Click(button, isAccepted)]_vars
  BY DEF Next, Click, Choose, Toggle
<1> QED BY <1>1, PTL DEF Spec, TellsOtherChoices
=============================================================================
