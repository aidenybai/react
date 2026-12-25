------------------------ MODULE ViewTransitionProofs ------------------------
EXTENDS ViewTransition, TLAPS

ASSUME ConstantTypes == Count \in Nat

Kinds == {None, Enter, Exit, Update}
Inv == TypeOK /\ CallsWhileAnimating

LEMMA KindType == \A old, new : Kind(old, new) \in {Enter, Exit, Update}
  BY DEF Kind

THEOREM Safety == Spec => []Inv
<1> USE ConstantTypes DEF None, Enter, Exit, Update, End, Contents
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, CallsWhileAnimating
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv, TypeOK, CallsWhileAnimating
  <2>1. ASSUME NEW content \in Contents, Ask(content) PROVE Inv'
    BY <2>1 DEF Ask
  <2>2. ASSUME NEW content \in Contents, Urge(content) PROVE Inv'
    BY <2>2 DEF Urge
  <2>3. CASE Start
    BY <2>3 DEF Start
  <2>4. CASE Capture
    BY <2>4, KindType DEF Capture
  <2>5. CASE Finish
    BY <2>5 DEF Finish
  <2>6. CASE Skip
    BY <2>6 DEF Skip
  <2>7. CASE Rest \/ UNCHANGED vars
    BY <2>7 DEF Rest, vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6, <2>7 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Ends == Spec => EndsEach
<1>1. [Next]_vars
          => [/\ told' \in {Enter, Exit, Update}
                   => phase = 1 /\ phase' = 2 /\ told' = Kind(shown, shown')
              /\ told' = End => phase = 2 /\ phase' < 2]_vars
  BY KindType DEF Next, Ask, Urge, Start, Capture, Finish, Skip, Rest, vars,
                  None, Enter, Exit, Update, End
<1> QED BY <1>1, PTL DEF Spec, EndsEach

THEOREM Waits == Spec => NeverInterrupts
<1>1. [Next]_vars => [phase = 2 /\ shown' # shown => latest' = shown']_vars
  BY DEF Next, Ask, Urge, Start, Capture, Finish, Skip, Rest, vars
<1> QED BY <1>1, PTL DEF Spec, NeverInterrupts
=============================================================================
