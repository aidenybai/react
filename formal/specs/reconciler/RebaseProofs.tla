---------------------------- MODULE RebaseProofs ----------------------------
EXTENDS Rebase, NaturalsInduction, TLAPS

ASSUME LimitType == Limit \in Nat

Step(queue, included, state, n) ==
    IF n \in included THEN Apply(state, queue[n].op) ELSE state

LEMMA StatesDef ==
    ASSUME NEW queue \in Seq(Update), NEW included
    PROVE  States(queue, included) =
               [n \in 0..Len(queue) |->
                   IF n = 0 THEN First
                   ELSE Step(queue, included, States(queue, included)[n - 1], n)]
<1> DEFINE Def(state, n) == Step(queue, included, state, n)
<1>1. FiniteNatInductiveDefHypothesis(States(queue, included), First, Def, 0, Len(queue))
  BY DEF FiniteNatInductiveDefHypothesis, States, Step
<1>2. Len(queue) \in Nat
  OBVIOUS
<1> HIDE DEF Def
<1>3. FiniteNatInductiveDefConclusion(States(queue, included), First, Def, 0, Len(queue))
  BY <1>1, <1>2, FiniteNatInductiveDef, Isa
<1> QED BY <1>3 DEF FiniteNatInductiveDefConclusion, Def

(* An update that is left out doesn't change what the earlier ones give. *)
LEMMA ReplayAppend ==
    ASSUME NEW queue \in Seq(Update), NEW update \in Update,
           NEW included \in SUBSET (DOMAIN queue)
    PROVE  Replay(Append(queue, update), included) = Replay(queue, included)
<1> DEFINE longer == Append(queue, update)
           P(n) == n <= Len(queue) =>
                       States(longer, included)[n] = States(queue, included)[n]
<1>1. longer \in Seq(Update) /\ Len(longer) = Len(queue) + 1 /\ Len(queue) \in Nat
  OBVIOUS
<1>2. \A n \in 1..Len(queue) : longer[n] = queue[n]
  OBVIOUS
<1>3. P(0)
  BY <1>1, StatesDef
<1>4. ASSUME NEW n \in Nat, P(n) PROVE P(n + 1)
  <2> SUFFICES ASSUME n + 1 <= Len(queue)
               PROVE  States(longer, included)[n + 1] = States(queue, included)[n + 1]
    OBVIOUS
  <2>1. n + 1 \in 0..Len(queue) /\ n + 1 \in 0..Len(longer) /\ n + 1 # 0 /\ (n + 1) - 1 = n
    BY <1>1
  <2>2. States(longer, included)[n + 1] = Step(longer, included, States(longer, included)[n], n + 1)
    BY <1>1, <2>1, StatesDef
  <2>3. States(queue, included)[n + 1] = Step(queue, included, States(queue, included)[n], n + 1)
    BY <1>1, <2>1, StatesDef
  <2> QED BY <1>1, <1>2, <1>4, <2>1, <2>2, <2>3 DEF Step
<1>5. \A n \in Nat : P(n)
  <2> HIDE DEF P
  <2> QED BY <1>3, <1>4, NatInduction, Isa
<1>6. States(longer, included)[Len(queue)] = States(queue, included)[Len(queue)]
  BY <1>1, <1>5
<1>7. /\ Len(longer) \in 0..Len(longer) /\ Len(longer) # 0
      /\ Len(longer) - 1 = Len(queue) /\ Len(longer) \notin included
  BY <1>1
<1>8. States(longer, included)[Len(longer)] = States(longer, included)[Len(queue)]
  BY <1>1, <1>7, StatesDef DEF Step
<1> QED BY <1>6, <1>8 DEF Replay

Inv == TypeOK /\ ShowsAReplay /\ SettlesInOrder

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  <2> SUFFICES ASSUME Init PROVE Inv
    OBVIOUS
  <2>1. updates = <<>> /\ updates \in Seq(Update) /\ DOMAIN updates = {} /\ Len(updates) = 0
    BY DEF Init
  <2>2. shown = Replay(updates, {})
    BY <2>1, StatesDef DEF Init, Replay
  <2>3. SyncOnes(updates) = {}
    BY <2>1 DEF SyncOnes
  <2> QED BY <2>1, <2>2, <2>3 DEF Inv, Init, TypeOK, ShowsAReplay, SettlesInOrder
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW op \in Op, DispatchSync(op) PROVE Inv'
    BY <2>1 DEF Inv, TypeOK, DispatchSync, Show, ShowsAReplay, SettlesInOrder, Update, Lanes
  <2>2. ASSUME NEW op \in Op, DispatchLater(op) PROVE Inv'
    <3> DEFINE update == [op |-> op, lane |-> "later"]
    <3>1. update \in Update /\ updates \in Seq(Update) /\ updates' = Append(updates, update)
      BY <2>2 DEF Inv, TypeOK, DispatchLater, Update, Lanes
    <3>2. PICK included \in SUBSET (DOMAIN updates) :
              SyncOnes(updates) \subseteq included /\ shown = Replay(updates, included)
      BY DEF Inv, ShowsAReplay
    <3>3. shown' = Replay(updates', included)
      BY <2>2, <3>1, <3>2, ReplayAppend DEF DispatchLater
    <3>4. SyncOnes(updates') = SyncOnes(updates)
      BY <3>1 DEF SyncOnes
    <3>5. included \in SUBSET (DOMAIN updates')
      BY <3>1, <3>2
    <3>6. TypeOK' /\ busy' = TRUE
      BY <2>2, <3>1 DEF Inv, TypeOK, DispatchLater
    <3> QED BY <3>2, <3>3, <3>4, <3>5, <3>6 DEF Inv, ShowsAReplay, SettlesInOrder
  <2>3. CASE Work
    BY <2>3 DEF Inv, TypeOK, Work, Show, ShowsAReplay, SettlesInOrder
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF Inv, TypeOK, vars, ShowsAReplay, SettlesInOrder
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
