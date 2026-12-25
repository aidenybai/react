--------------------------- MODULE EntangleProofs ---------------------------
EXTENDS Entangle, TLAPS

(* The rows hold the mates, so one step finds them. *)
Kept == \A a \in Lane : mates[a] \subseteq rows[a] /\ (mates[a] # {} => a \in entangled)

Inv == TypeOK /\ AreClasses /\ Kept

THEOREM Safety == Spec => [](TypeOK /\ AreClasses /\ NoneCommitsAlone)
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, AreClasses, Kept
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW lane \in Lane, Update(lane) PROVE Inv'
    BY <2>1 DEF Update, Inv, TypeOK, AreClasses, Kept
  <2>2. ASSUME NEW lanes \in SUBSET pending, Entangle(lanes) PROVE Inv'
    <3> DEFINE known  == lanes \cup UNION {rows[lane] \cap pending : lane \in lanes}
               merged == lanes \cup UNION {mates[lane] : lane \in lanes}
    <3>1. known \subseteq pending /\ pending \subseteq Lane /\ merged \subseteq known
      BY DEF Inv, TypeOK, Kept
    <3>2. /\ entangled' = entangled \cup known /\ pending' = pending
          /\ rows' = [lane \in Lane |->
                         IF lane \in known \/ (lane \in entangled /\ rows[lane] \cap known # {})
                         THEN rows[lane] \cup known
                         ELSE rows[lane]]
          /\ mates' = [lane \in Lane |-> IF lane \in merged THEN merged ELSE mates[lane]]
      BY <2>2 DEF Entangle
    <3>3. \A a \in Lane : a \notin merged => mates[a] \cap merged = {}
      BY DEF Inv, TypeOK, AreClasses
    <3> HIDE DEF known, merged
    <3>4. TypeOK'
      BY <3>1, <3>2 DEF Inv, TypeOK
    <3>5. AreClasses'
      BY <3>1, <3>2, <3>3 DEF Inv, TypeOK, AreClasses
    <3>6. Kept'
      BY <3>1, <3>2 DEF Inv, TypeOK, Kept
    <3> QED BY <3>4, <3>5, <3>6 DEF Inv
  <2>3. ASSUME NEW lanes \in SUBSET pending, Finish(lanes) PROVE Inv'
    <3> USE <2>3 DEF Finish, Inv, TypeOK
    <3>1. TypeOK'
      OBVIOUS
    <3>2. AreClasses'
      BY DEF AreClasses
    <3>3. Kept'
      BY DEF Kept, AreClasses
    <3> QED BY <3>1, <3>2, <3>3
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars, Inv, TypeOK, AreClasses, Kept
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1>3. Inv => NoneCommitsAlone
  BY DEF Inv, TypeOK, Kept, NoneCommitsAlone, Together
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Spec, Inv
=============================================================================
