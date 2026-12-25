--------------------------- MODULE ActivityProofs ---------------------------
(* For any number of updates and changes of the mode. *)
EXTENDS Activity, TLAPS

ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ NeverTears /\ HiddenHasNoLayoutEffects

LEMMA Initial == Init => Inv
BY LimitType DEF Init, Inv, TypeOK, NeverTears, HiddenHasNoLayoutEffects, IsHidden

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE LimitType DEF Inv, TypeOK, NeverTears, HiddenHasNoLayoutEffects
<1>1. ASSUME NEW isUrgent \in BOOLEAN, Update(isUrgent) \/ Toggle(isUrgent) PROVE Inv'
  BY <1>1 DEF Update, Toggle
<1>2. ASSUME NEW newOutside \in 0..Limit, NEW newInside \in 0..Limit, NEW newToggled \in 0..Limit,
             Commit(newOutside, newInside, newToggled)
      PROVE  Inv'
  <2>1. IsHidden(newToggled) \in BOOLEAN
    BY DEF IsHidden
  <2> QED BY <1>2, <2>1 DEF Commit
<1>3. ASSUME NEW newInside \in 0..Limit, Prerender(newInside) PROVE Inv'
  BY <1>3 DEF Prerender
<1>4. CASE RunEffects
  <2>1. IsHidden(toggled) \in BOOLEAN
    BY DEF IsHidden
  <2> QED BY <1>4, <2>1 DEF RunEffects
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Safety == Spec => []Inv
BY Initial, Step, PTL DEF Spec

THEOREM Memory == Spec => NeverForgets
<1>1. Inv /\ [Next]_vars => [inside <= inside' /\ outside <= outside']_vars
  BY LimitType DEF Inv, TypeOK, Next, vars, Update, Toggle, Commit, Prerender, RunEffects
<1> QED BY <1>1, Safety, PTL DEF Spec, NeverForgets
=============================================================================
