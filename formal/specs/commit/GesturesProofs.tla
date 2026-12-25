--------------------------- MODULE GesturesProofs ---------------------------
EXTENDS Gestures, TLAPS

Inv == TypeOK /\ ShowsTheTarget /\ StylesWhatIsThere /\ LeavesTheScreen

LEMMA StylesType == \A pages : Styles(pages) \subseteq SUBSET Parts
  BY DEF Styles

LEMMA Step == Inv /\ [Next]_vars => Inv' /\ [phase # "idle" /\ phase' # "idle" => screen' = screen]_vars
<1> SUFFICES ASSUME Inv, [Next]_vars
             PROVE Inv' /\ (phase # "idle" /\ phase' # "idle" => screen' = screen)
  OBVIOUS
<1> USE StylesType DEF Inv, TypeOK, ShowsTheTarget, StylesWhatIsThere, LeavesTheScreen, Phases
<1>1. ASSUME NEW page \in Page, Press(page) PROVE Inv' /\ screen' = screen
  BY <1>1 DEF Press
<1>2. ASSUME NEW page \in Page, Go(page) PROVE Inv' /\ phase = "idle"
  BY <1>2 DEF Go
<1>3. CASE Draw
  BY <1>3 DEF Draw
<1>4. CASE Clean
  BY <1>4 DEF Clean
<1>5. CASE LiftNearStart
  BY <1>5 DEF LiftNearStart
<1>6. CASE LiftNearEnd
  BY <1>6 DEF LiftNearEnd
<1>7. CASE LiftAndGo
  BY <1>7 DEF LiftAndGo
<1>8. CASE Arrive
  BY <1>8 DEF Arrive
<1>9. CASE Settle
  BY <1>9 DEF Settle
<1>11. CASE Prepare
  BY <1>11 DEF Prepare
<1>10. CASE UNCHANGED vars
  BY <1>10 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5, <1>6, <1>7, <1>8, <1>9, <1>10, <1>11 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY StylesType DEF Init, Inv, TypeOK, ShowsTheTarget, StylesWhatIsThere, LeavesTheScreen, Phases
<1> QED BY <1>1, Step, PTL DEF Spec

THEOREM Screen == Spec => GestureKeepsTheScreen
  BY Safety, Step, PTL DEF Spec, GestureKeepsTheScreen
=============================================================================
