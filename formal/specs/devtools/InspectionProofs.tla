-------------------------- MODULE InspectionProofs --------------------------
EXTENDS Inspection, TLAPS

ASSUME ConstantTypes == Nobody \notin Names /\ MaxVersion \in Nat /\ MaxOpen \in Nat

(* Once every answer has arrived, the panel has version v of n. *)
Known(n, v) ==
    /\ (\A j \in DOMAIN answers : answers[j].name # n) => shown[n].version = v
    /\ \A j \in DOMAIN answers :
          (answers[j].name = n /\ \A k \in DOMAIN answers : k > j => answers[k].name # n)
              => answers[j].version = v

(* An answer that isn't everything finds the panel with the version that it was made for. *)
Follows(i) ==
    LET n == answers[i].name
        v == answers[i].version
    IN  /\ (\A j \in DOMAIN answers : j < i => answers[j].name # n) => shown[n].version = v
        /\ \A j \in DOMAIN answers :
              (/\ j < i
               /\ answers[j].name = n
               /\ \A k \in DOMAIN answers : (j < k /\ k < i) => answers[k].name # n)
                  => answers[j].version = v

Ordered == \A i \in DOMAIN answers : answers[i].type # "full" => Follows(i)
Remembers == (recent \in Names /\ ~stale) => Known(recent, versions[recent])
Parts == \A i \in DOMAIN answers : answers[i].deep => answers[i].kept /\ answers[i].type # "same"
Selected ==
    /\ questions = <<>> => recent = panel
    /\ questions # <<>> => questions[Len(questions)].name = panel
    /\ \A i \in DOMAIN questions :
          questions[i].deep => /\ ~questions[i].force
                               /\ i = 1 => recent = questions[i].name
                               /\ i > 1 => questions[i - 1].name = questions[i].name

Inv == TypeOK /\ Ordered /\ Remembers /\ Parts /\ Selected /\ PartsAgree

LEMMA Initially == Init => Inv
  BY ConstantTypes DEF Init, Inv, TypeOK, Ordered, Remembers, Parts, Selected, PartsAgree, None

LEMMA Changes == ASSUME Inv, NEW n \in Names, Commit(n) PROVE Inv'
<1> USE ConstantTypes DEF Inv, Commit
<1>1. TypeOK' BY DEF TypeOK
<1>2. Ordered' BY DEF Ordered, Follows
<1>3. Remembers' BY DEF Remembers, Known, TypeOK
<1>4. Parts' /\ Selected' /\ PartsAgree' BY DEF Parts, Selected, PartsAgree
<1> QED BY <1>1, <1>2, <1>3, <1>4

LEMMA Asks == ASSUME Inv, NEW n \in Names, NEW deep \in BOOLEAN, Ask(n, deep) PROVE Inv'
<1> USE ConstantTypes DEF Inv, Ask
<1> DEFINE q == [name |-> n, deep |-> deep, force |-> shown[n].version = None]
<1>0. q \in Question BY DEF Question
<1>1. TypeOK' BY <1>0 DEF TypeOK
<1>2. Ordered' /\ Remembers' BY DEF Ordered, Follows, Remembers, Known
<1>3. Selected'
  <2>1. questions' = Append(questions, q) /\ questions \in Seq(Question) BY DEF TypeOK
  <2>2. /\ Len(questions') = Len(questions) + 1
        /\ questions'[Len(questions) + 1] = q
        /\ \A i \in DOMAIN questions : questions'[i] = questions[i]
    BY <2>1, <1>0
  <2>3. panel' = n /\ recent' = recent /\ (deep => panel = n /\ ~q.force)
    OBVIOUS
  <2>4. DOMAIN questions = 1..Len(questions) /\ DOMAIN questions' = 1..(Len(questions) + 1) /\ Len(questions) \in Nat
    BY <2>1, <2>2, <1>1 DEF TypeOK
  <2>5. /\ Len(questions) = 0 => questions = <<>>
        /\ Len(questions) # 0 => questions # <<>>
    BY <2>1
  <2> HIDE DEF q, Ask
  <2>6. ASSUME NEW i \in DOMAIN questions', questions'[i].deep
        PROVE  /\ ~questions'[i].force
               /\ i = 1 => recent' = questions'[i].name
               /\ i > 1 => questions'[i - 1].name = questions'[i].name
    <3>1. CASE i \in DOMAIN questions
      <4>1. i > 1 => i - 1 \in DOMAIN questions BY <2>4, <3>1
      <4> QED BY <2>2, <2>3, <2>6, <3>1, <4>1 DEF Selected
    <3>2. CASE i = Len(questions) + 1
      <4>1. questions'[i] = q /\ q.deep = deep /\ q.name = n BY <2>2, <3>2 DEF q
      <4>2. i > 1 => i - 1 = Len(questions) /\ i - 1 \in DOMAIN questions BY <2>4, <3>2
      <4> QED BY <2>2, <2>3, <2>4, <2>5, <2>6, <3>2, <4>1, <4>2 DEF Selected
    <3> QED BY <2>4, <3>1, <3>2
  <2>7. questions' # <<>> /\ questions'[Len(questions')].name = panel'
    BY <2>2, <2>3, <2>4 DEF q
  <2> QED BY <2>6, <2>7 DEF Selected
<1>4. Parts' /\ PartsAgree' BY DEF Parts, PartsAgree
<1> QED BY <1>1, <1>2, <1>3, <1>4

LEMMA Replies == ASSUME Inv, Answer PROVE Inv'
<1> USE ConstantTypes DEF Inv
<1> DEFINE q == Head(questions)
           isRecent == q.name = recent /\ ~q.force
           type == IF isRecent /\ ~stale THEN (IF q.deep THEN "part" ELSE "same") ELSE "full"
           a == [name |-> q.name, deep |-> q.deep, type |-> type,
                 version |-> versions[q.name], kept |-> kept']
<1>1. /\ q \in Question
      /\ q = questions[1]
      /\ a \in Answers
      /\ kept' = (isRecent /\ (kept \/ q.deep))
  BY DEF Answer, TypeOK, Question, Answers
<1>2. /\ answers' = Append(answers, a)
      /\ Len(answers') = Len(answers) + 1
      /\ answers'[Len(answers) + 1] = a
      /\ \A i \in DOMAIN answers : answers'[i] = answers[i]
      /\ DOMAIN answers' = DOMAIN answers \cup {Len(answers) + 1}
      /\ recent' = q.name
      /\ stale' = FALSE
      /\ shown' = shown /\ versions' = versions /\ panel' = panel
  BY <1>1 DEF Answer, TypeOK
<1>3. TypeOK' BY <1>1, <1>2 DEF TypeOK, Answer, Question
<1> HIDE DEF q
<1>4. a.type # "full" => Known(a.name, a.version)
  BY <1>1 DEF Remembers, Question
<1>5. Ordered'
  <2> SUFFICES ASSUME NEW i \in DOMAIN answers', answers'[i].type # "full" PROVE Follows(i)'
    BY DEF Ordered
  <2>1. CASE i \in DOMAIN answers
    <3>1. Follows(i) BY <1>2, <2>1 DEF Ordered
    <3>2. \A j \in DOMAIN answers' : j < i => j \in DOMAIN answers BY <1>2, <2>1 DEF TypeOK
    <3> QED BY <1>2, <2>1, <3>1, <3>2 DEF Follows
  <2>2. CASE i = Len(answers) + 1
    <3>1. Known(a.name, a.version) BY <1>2, <1>4, <2>2
    <3>2. \A j \in DOMAIN answers' : j < i <=> j \in DOMAIN answers BY <1>2, <2>2 DEF TypeOK
    <3> HIDE DEF a
    <3> QED BY <1>2, <2>2, <3>1, <3>2 DEF Follows, Known
  <2> QED BY <1>2, <2>1, <2>2
<1>6. Remembers'
  <2>1. \A j \in DOMAIN answers : j < Len(answers) + 1 BY DEF TypeOK
  <2>2. a.name = q.name /\ a.version = versions[q.name] OBVIOUS
  <2> HIDE DEF a
  <2> QED BY <1>2, <2>1, <2>2 DEF Remembers, Known
<1>7. Parts'
  <2>1. q.deep => isRecent
    BY <1>1 DEF Selected, Answer, TypeOK, Question
  <2>2. a.deep => a.kept /\ a.type # "same"
    BY <1>1, <2>1
  <2> HIDE DEF a
  <2> QED BY <1>2, <2>2 DEF Parts
<1>8. Selected'
  <2>1. /\ questions' = Tail(questions)
        /\ questions # <<>>
        /\ Len(questions') = Len(questions) - 1
        /\ \A i \in DOMAIN questions' : i + 1 \in DOMAIN questions /\ questions'[i] = questions[i + 1]
    BY DEF Answer, TypeOK
  <2>2. questions' = <<>> => Len(questions) = 1 BY <2>1 DEF TypeOK
  <2>3. questions' # <<>> => questions'[Len(questions')] = questions[Len(questions)]
    BY <2>1, <1>3 DEF TypeOK
  <2> QED BY <1>1, <1>2, <2>1, <2>2, <2>3 DEF Selected, TypeOK
<1>9. PartsAgree' BY <1>2 DEF PartsAgree
<1> QED BY <1>3, <1>5, <1>6, <1>7, <1>8, <1>9

LEMMA Right == Inv => AnswersRight
<1> SUFFICES ASSUME Inv, answers # <<>>
             PROVE  LET a == Head(answers)
                        next == Merge(shown[a.name], a)
                    IN  next.version = a.version /\ (a.deep => next.deep = a.version)
  BY DEF AnswersRight
<1> DEFINE a == Head(answers)
<1>1. a = answers[1] /\ a \in Answers /\ 1 \in DOMAIN answers BY DEF Inv, TypeOK
<1>2. a.type # "full" => shown[a.name].version = a.version
  BY <1>1 DEF Inv, Ordered, Follows, TypeOK
<1>3. a.deep => a.kept /\ a.type # "same" BY <1>1 DEF Inv, Parts
<1>4. shown[a.name] \in [version : {None} \cup 0..MaxVersion, deep : {None} \cup 0..MaxVersion]
  BY <1>1 DEF Inv, TypeOK, Answers
<1> HIDE DEF a
<1>5. Merge(shown[a.name], a).version = a.version /\ (a.deep => Merge(shown[a.name], a).deep = a.version)
  BY <1>1, <1>2, <1>3, <1>4 DEF Merge, Answers
<1> QED BY <1>5 DEF a

LEMMA Arrives == ASSUME Inv, Receive PROVE Inv'
<1> USE ConstantTypes DEF Inv
<1> DEFINE a == Head(answers)
<1>1. a = answers[1] /\ a \in Answers /\ answers # <<>> /\ 1 \in DOMAIN answers BY DEF Receive, TypeOK
<1>2. /\ answers' = Tail(answers)
      /\ \A i \in DOMAIN answers' : i + 1 \in DOMAIN answers /\ answers'[i] = answers[i + 1]
      /\ \A i \in DOMAIN answers : i # 1 => i - 1 \in DOMAIN answers' /\ answers[i] = answers'[i - 1]
      /\ DOMAIN answers \subseteq Nat \ {0} /\ DOMAIN answers' \subseteq Nat \ {0}
  BY <1>1 DEF Receive, TypeOK
<1>3. shown' = [shown EXCEPT ![a.name] = Merge(@, a)]
      /\ UNCHANGED <<versions, recent, stale, kept, questions, panel>>
  BY DEF Receive
<1>4. Merge(shown[a.name], a) \in [version : {None} \cup 0..MaxVersion, deep : {None} \cup 0..MaxVersion]
  BY <1>1 DEF Merge, TypeOK, Answers
<1>5. /\ shown'[a.name].version = a.version
      /\ \A n \in Names : n # a.name => shown'[n] = shown[n]
  BY <1>1, <1>3, Right DEF AnswersRight, TypeOK, Answers
<1>6. TypeOK' BY <1>1, <1>2, <1>3, <1>4 DEF TypeOK, Answers
<1>7. PartsAgree'
  <2>1. Merge(shown[a.name], a).deep \in {None, Merge(shown[a.name], a).version}
    BY <1>1, Right DEF Merge, AnswersRight, PartsAgree, TypeOK, Answers
  <2> QED BY <1>1, <1>3, <2>1 DEF PartsAgree, TypeOK, Answers
<1> HIDE DEF a
<1>8. Ordered'
  <2> SUFFICES ASSUME NEW i \in DOMAIN answers', answers'[i].type # "full" PROVE Follows(i)'
    BY DEF Ordered
  <2>1. Follows(i + 1) /\ i + 1 \in DOMAIN answers /\ answers'[i] = answers[i + 1]
    BY <1>2 DEF Ordered
  <2> DEFINE n == answers'[i].name
             v == answers'[i].version
  <2>2. n \in Names BY <1>6 DEF TypeOK, Answers
  <2>3. ASSUME \A j \in DOMAIN answers' : j < i => answers'[j].name # n PROVE shown'[n].version = v
    <3>1. \A j \in DOMAIN answers : (1 < j /\ j < i + 1) => answers[j].name # n BY <1>2, <2>3
    <3>2. CASE a.name = n BY <1>1, <1>2, <1>5, <2>1, <3>1, <3>2 DEF Follows
    <3>3. CASE a.name # n
      <4>1. \A j \in DOMAIN answers : j < i + 1 => answers[j].name # n BY <1>1, <1>2, <3>1, <3>3
      <4> QED BY <1>5, <2>1, <2>2, <3>3, <4>1 DEF Follows
    <3> QED BY <3>2, <3>3
  <2>4. ASSUME NEW j \in DOMAIN answers', j < i, answers'[j].name = n,
               \A k \in DOMAIN answers' : (j < k /\ k < i) => answers'[k].name # n
        PROVE  answers'[j].version = v
    <3>1. \A k \in DOMAIN answers : (j + 1 < k /\ k < i + 1) => answers[k].name # n BY <1>2, <2>4
    <3> QED BY <1>2, <2>1, <2>4, <3>1 DEF Follows
  <2> QED BY <2>3, <2>4 DEF Follows
<1>9. Remembers'
  <2> SUFFICES ASSUME recent \in Names, ~stale PROVE Known(recent, versions[recent])'
    BY <1>3 DEF Remembers
  <2>1. Known(recent, versions[recent]) BY DEF Remembers
  <2>2. ASSUME \A j \in DOMAIN answers' : answers'[j].name # recent
        PROVE  shown'[recent].version = versions[recent]
    <3>1. \A j \in DOMAIN answers : j > 1 => answers[j].name # recent BY <1>2, <2>2
    <3>2. CASE a.name = recent BY <1>1, <1>5, <2>1, <3>1, <3>2 DEF Known
    <3>3. CASE a.name # recent
      <4>1. \A j \in DOMAIN answers : answers[j].name # recent BY <1>1, <1>2, <3>1, <3>3
      <4> QED BY <1>5, <2>1, <3>3, <4>1 DEF Known
    <3> QED BY <3>2, <3>3
  <2>3. ASSUME NEW j \in DOMAIN answers', answers'[j].name = recent,
               \A k \in DOMAIN answers' : k > j => answers'[k].name # recent
        PROVE  answers'[j].version = versions[recent]
    <3>1. \A k \in DOMAIN answers : k > j + 1 => answers[k].name # recent BY <1>2, <2>3
    <3> QED BY <1>2, <2>1, <2>3, <3>1 DEF Known
  <2> QED BY <1>3, <2>2, <2>3 DEF Known
<1>10. Parts' BY <1>2 DEF Parts
<1>11. Selected' BY <1>3 DEF Selected
<1> QED BY <1>6, <1>7, <1>8, <1>9, <1>10, <1>11

THEOREM Safety == Spec => [](Inv /\ AnswersRight)
<1>1. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE UNCHANGED vars
    BY <2>1 DEF vars, Inv, TypeOK, Ordered, Follows, Remembers, Known, Parts, Selected, PartsAgree
  <2> QED BY <2>1, Changes, Asks, Replies, Arrives DEF Next
<1> QED BY <1>1, Initially, Right, PTL DEF Spec
=============================================================================
