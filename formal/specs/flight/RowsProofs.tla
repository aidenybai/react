----------------------------- MODULE RowsProofs -----------------------------
EXTENDS Rows, TLAPS

LEMMA AnswerType ==
    ASSUME NEW row, NEW here, NEW bad
    PROVE  Answer(row, here, bad) \in {"value", "error", "waiting"}
BY DEF Answer

(* A row that has arrived has its answer in every set that has all it needs. *)
LEMMA Exclusive ==
    ASSUME NEW row, NEW here, NEW bad,
           here \subseteq Row, here \cap bad = {}, Ready(row, here)
    PROVE  ~Broken(row, here, bad)
<1>1. PICK set \in SUBSET here :
        row \in set /\ \A other \in set : refs[other] \subseteq set
  BY DEF Ready
<1>2. set \in SUBSET (Row \ bad)
  BY <1>1
<1> QED BY <1>1, <1>2 DEF Broken

(* More rows and more errors never take an answer back. *)
LEMMA Monotone ==
    ASSUME NEW row, NEW here, NEW bad, NEW more, NEW worse,
           here \subseteq more, bad \subseteq worse,
           more \subseteq Row, more \cap worse = {},
           Settled(Answer(row, here, bad))
    PROVE  Answer(row, more, worse) = Answer(row, here, bad)
<1>1. CASE Ready(row, here)
  <2>1. Ready(row, more)
    BY <1>1 DEF Ready
  <2> QED BY <1>1, <2>1 DEF Answer
<1>2. CASE ~Ready(row, here)
  <2>1. Broken(row, here, bad)
    BY <1>2 DEF Answer, Settled
  <2>2. Broken(row, more, worse)
    <3> SUFFICES ASSUME NEW set \in SUBSET (Row \ worse),
                        row \in set,
                        \A other \in set \cap more : refs[other] \subseteq set
                 PROVE  FALSE
      BY DEF Broken
    <3>1. set \in SUBSET (Row \ bad)
      OBVIOUS
    <3>2. \A other \in set \cap here : refs[other] \subseteq set
      OBVIOUS
    <3> QED BY <2>1, <3>1, <3>2 DEF Broken
  <2>3. ~Ready(row, more)
    BY <2>2, Exclusive
  <2> QED BY <1>2, <2>1, <2>2, <2>3 DEF Answer
<1> QED BY <1>1, <1>2

(* Once every row is here or is an error, nothing is left to wait for. *)
LEMMA Complete ==
    ASSUME NEW row \in Row, NEW here, NEW bad, here \cup bad = Row
    PROVE  Answer(row, here, bad) # "waiting"
<1> SUFFICES ASSUME ~Broken(row, here, bad) PROVE Ready(row, here)
  BY DEF Answer
<1>1. PICK set \in SUBSET (Row \ bad) :
        row \in set /\ \A other \in set \cap here : refs[other] \subseteq set
  BY DEF Broken
<1>2. set \in SUBSET here
  BY <1>1
<1> QED BY <1>1, <1>2 DEF Ready

Inv == TypeOK /\ NoneIsLost

LEMMA TellKeeps ==
    ASSUME TypeOK, NEW here, NEW bad, Tell(here, bad)
    PROVE  /\ reader' \in [Row -> Answers]
           /\ \A row \in Row : reader'[row] # "none" => reader'[row] = Answer(row, here, bad)
BY AnswerType DEF Tell, TypeOK, Answers

LEMMA Step ==
    ASSUME Inv, [Next]_vars
    PROVE  /\ Inv'
           /\ \A row \in Row : Settled(reader[row]) => reader'[row] = reader[row]
<1> USE DEF Inv
<1>1. ASSUME NEW row \in Row, Arrive(row) PROVE Inv' /\ \A other \in Row :
        Settled(reader[other]) => reader'[other] = reader[other]
  <2>1. TypeOK'
    BY <1>1, TellKeeps DEF Arrive, TypeOK
  <2>2. NoneIsLost'
    BY <1>1, TellKeeps DEF Arrive, NoneIsLost, Answer, Ready, Broken
  <2>3. ASSUME NEW other \in Row, Settled(reader[other]) PROVE reader'[other] = reader[other]
    <3>1. reader[other] = Answer(other, arrived, failed) /\ reader[other] # "none"
      BY <2>3 DEF NoneIsLost, Settled
    <3>2. reader'[other] = Answer(other, arrived', failed)
      BY <1>1, <3>1 DEF Arrive, Tell
    <3>3. Answer(other, arrived', failed) = Answer(other, arrived, failed)
      BY <1>1, <2>1, <2>3, <3>1, Monotone DEF Arrive, TypeOK
    <3> QED BY <3>1, <3>2, <3>3
  <2> QED BY <2>1, <2>2, <2>3
<1>2. ASSUME NEW row \in Row, Fail(row) PROVE Inv' /\ \A other \in Row :
        Settled(reader[other]) => reader'[other] = reader[other]
  <2>1. TypeOK'
    BY <1>2, TellKeeps DEF Fail, TypeOK
  <2>2. NoneIsLost'
    BY <1>2, TellKeeps DEF Fail, NoneIsLost, Answer, Ready, Broken
  <2>3. ASSUME NEW other \in Row, Settled(reader[other]) PROVE reader'[other] = reader[other]
    <3>1. reader[other] = Answer(other, arrived, failed) /\ reader[other] # "none"
      BY <2>3 DEF NoneIsLost, Settled
    <3>2. reader'[other] = Answer(other, arrived, failed')
      BY <1>2, <3>1 DEF Fail, Tell
    <3>3. Answer(other, arrived, failed') = Answer(other, arrived, failed)
      BY <1>2, <2>1, <2>3, <3>1, Monotone DEF Fail, TypeOK
    <3> QED BY <3>1, <3>2, <3>3
  <2> QED BY <2>1, <2>2, <2>3
<1>3. ASSUME Close PROVE Inv' /\ \A other \in Row :
        Settled(reader[other]) => reader'[other] = reader[other]
  <2>1. TypeOK'
    BY <1>3, TellKeeps DEF Close, TypeOK
  <2>2. NoneIsLost'
    BY <1>3, TellKeeps DEF Close, NoneIsLost, Answer, Ready, Broken
  <2>3. ASSUME NEW other \in Row, Settled(reader[other]) PROVE reader'[other] = reader[other]
    <3>1. reader[other] = Answer(other, arrived, failed) /\ reader[other] # "none"
      BY <2>3 DEF NoneIsLost, Settled
    <3>2. reader'[other] = Answer(other, arrived, failed')
      BY <1>3, <3>1 DEF Close, Tell
    <3>3. failed \subseteq failed' /\ arrived \cap failed' = {} /\ arrived \subseteq Row
      BY <1>3 DEF Close, TypeOK
    <3>4. Answer(other, arrived, failed') = Answer(other, arrived, failed)
      BY <2>3, <3>1, <3>3, Monotone
    <3> QED BY <3>1, <3>2, <3>4
  <2> QED BY <2>1, <2>2, <2>3
<1>4. ASSUME NEW row \in Row, Read(row) PROVE Inv' /\ \A other \in Row :
        Settled(reader[other]) => reader'[other] = reader[other]
  <2>1. TypeOK'
    BY <1>4, AnswerType DEF Read, TypeOK, Answers
  <2>2. NoneIsLost'
    BY <1>4 DEF Read, TypeOK, NoneIsLost, Answer, Ready, Broken
  <2> QED BY <1>4, <2>1, <2>2 DEF Read, TypeOK, Settled
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars, TypeOK, NoneIsLost, Answer, Ready, Broken
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Safety == Spec => [](TypeOK /\ NoneIsLost /\ OneOutcome /\ ClosedSettles)
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, NoneIsLost, Answers
<1>2. Inv /\ [Next]_vars => Inv'
  BY Step
<1>3. Inv => OneOutcome
  BY Exclusive DEF Inv, TypeOK, OneOutcome
<1>4. Inv => ClosedSettles
  BY Complete DEF Inv, TypeOK, NoneIsLost, ClosedSettles
<1> QED BY <1>1, <1>2, <1>3, <1>4, PTL DEF Spec, Inv

THEOREM Once == Spec => SettlesOnce
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, NoneIsLost, Answers
<1>2. Inv /\ [Next]_vars => Inv'
  BY Step
<1>3. Inv /\ [Next]_vars =>
        [\A row \in Row : Settled(reader[row]) => reader'[row] = reader[row]]_vars
  BY Step
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Spec, SettlesOnce
=============================================================================
