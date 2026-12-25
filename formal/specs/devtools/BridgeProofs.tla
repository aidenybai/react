---------------------------- MODULE BridgeProofs ----------------------------
EXTENDS Bridge, TLAPS, SequenceTheorems

ASSUME LimitType == Limit \in Nat

Inv == TypeOK /\ InOrder /\ NeverStuck /\ EndsWithShutdown

LEMMA AnswersType == ASSUME NEW messages \in Seq(Message)
                     PROVE  Answers(messages) \in Seq(Message)
<1>1. SelectSeq(messages, IsAsk) \in Seq(Message)
  OBVIOUS
<1>2. Len(SelectSeq(messages, IsAsk)) \in Nat
  BY <1>1
<1> QED BY <1>2 DEF Answers, Message

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, InOrder, NeverStuck, EndsWithShutdown
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv, TypeOK, InOrder, NeverStuck, EndsWithShutdown
  <2>1. ASSUME NEW message \in {"tell", "ask"}, Send(message) PROVE Inv'
    BY <2>1 DEF Send, Message
  <2>2. CASE Flush
    <3>1. Answers(queue) \in Seq(Message)
      BY AnswersType
    <3> DEFINE answers == Answers(queue)
    <3> HIDE DEF answers
    <3>2. answers \in Seq(Message)
      BY <3>1 DEF answers
    <3>3. /\ sent' = sent \o answers
          /\ wall' = (wall \o queue) \o answers
          /\ queue' = <<>>
          /\ scheduled' = FALSE
          /\ down' = down
      BY <2>2 DEF Flush, answers
    <3>4. TypeOK' /\ NeverStuck'
      BY <3>2, <3>3
    <3>5. InOrder'
      BY <3>2, <3>3
    <3>6. EndsWithShutdown'
      BY <2>2, <3>3 DEF Flush
    <3> QED BY <3>4, <3>5, <3>6
  <2>3. CASE Shutdown
    <3>1. "shutdown" \in Message
      BY DEF Message
    <3> QED BY <2>3, <3>1 DEF Shutdown
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
