---------------------------- MODULE StreamProofs ----------------------------
EXTENDS Stream, TLAPS

ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ NothingIsLost /\ ErrorHasACause /\ OnlyAnswers

LEMMA Start == Init => Inv
BY LimitType DEF Init, Inv, TypeOK, NothingIsLost, ErrorHasACause, OnlyAnswers

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1> USE LimitType DEF Inv, TypeOK, NothingIsLost, ErrorHasACause, OnlyAnswers
<1>1. CASE Yield
  BY <1>1 DEF Yield
<1>2. CASE Abort
  BY <1>2 DEF Abort
<1>3. CASE Ask
  BY <1>3 DEF Ask, Answer
<1>4. CASE Deliver
  BY <1>4 DEF Deliver, Answer
<1>5. ASSUME NEW outcome \in {"done", "error"}, End(outcome) PROVE Inv'
  BY <1>5 DEF End
<1>6. CASE UNCHANGED vars
  BY <1>6 DEF vars
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5, <1>6 DEF Next

THEOREM Safety == Spec => []Inv
BY Start, Step, PTL DEF Spec

LEMMA StepOnce == Inv /\ [Next]_vars => [last # "none" => last' = last /\ got' = got]_vars
BY DEF Next, Yield, Abort, Ask, Deliver, End, Answer, Inv, TypeOK, vars

THEOREM Once == Spec => EndsOnce
BY Safety, StepOnce, PTL DEF Spec, EndsOnce
=============================================================================
