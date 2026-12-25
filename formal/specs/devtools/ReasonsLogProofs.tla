-------------------------- MODULE ReasonsLogProofs --------------------------
EXTENDS ReasonsLog, TLAPS

ASSUME UsesType ==
    /\ AppUses \subseteq Inputs
    /\ CounterUses \subseteq Inputs
    /\ BoxUses \subseteq Inputs

Entry == [Components -> SUBSET Inputs]
TypeOK ==
    /\ now \in [Inputs -> Values]
    /\ began \in [Inputs -> Values]
    /\ log \in Seq(Entry)
    /\ profile \in Seq(Entry)

(* What the log leaves out has not changed since the recording began. *)
LogComplete ==
    \A c \in Components : \A i \in Uses[c] : ~Lists(log, c, i) => now[i] = began[i]

LogAgrees ==
    \A k \in 1..Len(log) : \A c, d \in Components : \A i \in Uses[c] \cap Uses[d] :
        i \in log[k][c] <=> i \in log[k][d]

Inv ==
    /\ TypeOK
    /\ LogComplete
    /\ LogAgrees
    /\ phase = "before" => log = <<>>
    /\ phase = "after" => profile = log
    /\ phase # "after" => profile = <<>>

LEMMA ReasonsType ==
    ASSUME NEW old, NEW new
    PROVE  Reasons(old, new) \in Entry
BY UsesType DEF Reasons, Entry, Components, Uses

THEOREM Safety == Spec => [](Complete /\ Agrees)
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, LogComplete, LogAgrees
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE Start
    BY <2>1 DEF Start, Inv, TypeOK, LogComplete, LogAgrees, Lists
  <2>2. CASE Stop
    BY <2>2 DEF Stop, Inv, TypeOK, LogComplete, LogAgrees, Lists
  <2>3. ASSUME NEW new \in [Inputs -> Values], Commit(new) PROVE Inv'
    <3>1. CASE phase = "before"
      BY <2>3, <3>1 DEF Commit, Inv, TypeOK, LogComplete, LogAgrees, Lists
    <3>2. CASE phase = "during"
      <4> DEFINE entry == Reasons(now, new)
      <4>1. /\ log' = Append(log, entry) /\ now' = new /\ began' = began
            /\ phase' = "during" /\ profile' = profile
        BY <2>3, <3>2 DEF Commit
      <4>2. entry \in Entry /\ log \in Seq(Entry)
        BY ReasonsType DEF Inv, TypeOK
      <4>3. /\ log' \in Seq(Entry)
            /\ Len(log') = Len(log) + 1
            /\ log'[Len(log) + 1] = entry
            /\ \A k \in 1..Len(log) : log'[k] = log[k]
        BY <4>1, <4>2
      <4>4. ASSUME NEW c \in Components, NEW i \in Uses[c] PROVE i \in entry[c] <=> now[i] # new[i]
        BY <4>4 DEF Reasons
      <4>5. TypeOK'
        BY <4>1, <4>3 DEF Inv, TypeOK
      <4>6. LogComplete'
        <5> SUFFICES ASSUME NEW c \in Components, NEW i \in Uses[c], ~Lists(log', c, i)
                     PROVE  now'[i] = began'[i]
          BY DEF LogComplete
        <5>1. Len(log) \in Nat /\ Len(log) + 1 \in 1..Len(log')
          BY <4>2, <4>3
        <5>2. i \notin entry[c]
          BY <4>3, <5>1 DEF Lists
        <5>3. ~Lists(log, c, i)
          BY <4>2, <4>3 DEF Lists
        <5> QED BY <4>1, <4>4, <5>2, <5>3 DEF Inv, LogComplete
      <4>7. LogAgrees'
        <5> SUFFICES ASSUME NEW k \in 1..Len(log'), NEW c \in Components, NEW d \in Components,
                            NEW i \in Uses[c] \cap Uses[d]
                     PROVE  i \in log'[k][c] <=> i \in log'[k][d]
          BY DEF LogAgrees
        <5>1. CASE k = Len(log) + 1
          BY <5>1, <4>3, <4>4
        <5>2. CASE k \in 1..Len(log)
          BY <5>2, <4>3 DEF Inv, LogAgrees
        <5> QED BY <5>1, <5>2, <4>2, <4>3
      <4> QED BY <4>1, <4>5, <4>6, <4>7, <3>2 DEF Inv
    <3> QED BY <2>3, <3>1, <3>2 DEF Commit
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars, Inv, TypeOK, LogComplete, LogAgrees, Lists
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1>3. Inv => Complete /\ Agrees
  BY DEF Inv, Complete, Agrees, LogComplete, LogAgrees, Lists
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Spec
=============================================================================
