------------------------- MODULE StylesheetsProofs --------------------------
EXTENDS Stylesheets, TLAPS

ASSUME ConstantTypes == Count \in Nat \ {0} /\ Limit \in Nat

Inv == TypeOK /\ IsGrouped /\ IsStyled

LEMMA ReactKeeps ==
    ASSUME Inv, NEW isHurried \in BOOLEAN, React(isHurried),
           asked' \in SUBSET SUBSET Sheets, loaded' \in SUBSET Sheets, loaded \subseteq loaded'
    PROVE /\ order' \in Orders /\ shown' \in SUBSET Sheets /\ hurried' \in SUBSET Sheets
          /\ IsGrouped' /\ IsStyled'
<1>1. order' \in Orders /\ Grouped(order') /\ Range(order) \subseteq Range(order')
  BY DEF React, Extends
<1>2. CASE shown' = shown /\ hurried' = hurried
  BY <1>1, <1>2 DEF Inv, TypeOK, IsGrouped, IsStyled
<1>3. ASSUME NEW sheets \in asked',
             shown' = sheets,
             sheets \subseteq Range(order'),
             hurried' = IF isHurried THEN hurried \cup sheets ELSE hurried,
             isHurried \/ sheets \ hurried \subseteq loaded'
      PROVE /\ shown' \in SUBSET Sheets /\ hurried' \in SUBSET Sheets
            /\ IsStyled'
  <2>1. CASE isHurried
    BY <1>3, <2>1 DEF Inv, TypeOK, IsStyled
  <2>2. CASE ~isHurried
    BY <1>3, <2>2 DEF Inv, TypeOK, IsStyled
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>2, <1>3 DEF React, IsGrouped

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  <2> SUFFICES ASSUME Init PROVE Inv
    OBVIOUS
  <2>1. <<>> \in [1..0 -> Sheets] /\ DOMAIN <<>> = {}
    OBVIOUS
  <2>2. order \in Orders
    <3>1. 0 \in 0..Count
      BY ConstantTypes
    <3> QED BY <2>1, <3>1 DEF Init, Orders
  <2> QED BY <2>1, <2>2, ConstantTypes
          DEF Init, Inv, TypeOK, IsGrouped, Grouped, IsStyled, Range
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW sheets \in SUBSET Sheets, Update(sheets) PROVE Inv'
    <3>1. React(FALSE) /\ asked' \in SUBSET SUBSET Sheets /\ loaded' = loaded /\ updates' \in 0..Limit
      BY <2>1, ConstantTypes DEF Update, Inv, TypeOK
    <3> QED BY <3>1, ReactKeeps DEF Inv, TypeOK
  <2>2. ASSUME NEW sheet \in Sheets, Load(sheet) PROVE Inv'
    <3>1. React(FALSE) /\ asked' = asked /\ loaded' = loaded \cup {sheet} /\ updates' = updates
      BY <2>2 DEF Load
    <3> QED BY <3>1, ReactKeeps DEF Inv, TypeOK
  <2>3. ASSUME NEW isTimeout \in BOOLEAN, Work(isTimeout) PROVE Inv'
    <3>1. React(isTimeout) /\ asked' = asked /\ loaded' = loaded /\ updates' = updates
      BY <2>3 DEF Work
    <3> QED BY <3>1, ReactKeeps DEF Inv, TypeOK
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars, Inv, TypeOK, IsGrouped, IsStyled
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Keeps == Spec => NeverRemoves
<1>1. [Next]_vars => [Range(order) \subseteq Range(order')]_vars
  BY DEF Next, Update, Load, Work, React, Extends
<1> QED BY <1>1, PTL DEF Spec, NeverRemoves
=============================================================================
