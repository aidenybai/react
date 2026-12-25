----------------------------- MODULE TreeProofs -----------------------------
(* What the shape of a document gives, for trees of any size. *)
EXTENDS Tree, NaturalsInduction, TLAPS

(* The shape of a document that Fizz writes, and of one that stays as it is. *)
Fit(parts, parent, seen) ==
    /\ seen \in [parts -> Shown]
    /\ seen[Shell] \in {"none", "content"}
    /\ \A b \in parts \ {Shell} : (seen[b] # "none") <=> (seen[parent[b]] = "content")

LEMMA NothingBeforeTheShell ==
    ASSUME NEW n \in Nat, NEW parent \in Trees(1..n), NEW seen, Fit(1..n, parent, seen)
    PROVE  \A b \in 1..n : seen[b] # "none" => seen[Shell] = "content"
<1> DEFINE P(b) == b \in 1..n => (seen[b] # "none" => seen[Shell] = "content")
<1>1. ASSUME NEW b \in Nat, \A m \in 0..(b - 1) : P(m) PROVE P(b)
  <2> SUFFICES ASSUME b \in 1..n, seen[b] # "none" PROVE seen[Shell] = "content"
    OBVIOUS
  <2>1. CASE b = Shell
    BY <2>1 DEF Fit
  <2>2. CASE b # Shell
    <3>1. parent[b] \in 1..n /\ parent[b] \in 0..(b - 1) /\ seen[parent[b]] = "content"
      BY <2>2 DEF Fit, Trees
    <3> QED BY <3>1, <1>1
  <2> QED BY <2>1, <2>2
<1>2. \A b \in Nat : P(b)
  <2> HIDE DEF P
  <2> QED BY <1>1, GeneralNatInduction, Isa
<1> QED BY <1>2

LEMMA AllOrNothing ==
    ASSUME NEW n \in Nat, NEW parent \in Trees(1..n), NEW seen, Fit(1..n, parent, seen),
           seen[Shell] = "content", \A b \in 1..n : seen[b] \in {"none", "content"}
    PROVE  \A b \in 1..n : seen[b] = "content"
<1> DEFINE P(b) == b \in 1..n => seen[b] = "content"
<1>1. ASSUME NEW b \in Nat, \A m \in 0..(b - 1) : P(m) PROVE P(b)
  <2> SUFFICES ASSUME b \in 1..n PROVE seen[b] = "content"
    OBVIOUS
  <2>1. CASE b = Shell
    BY <2>1
  <2>2. CASE b # Shell
    <3>1. parent[b] \in 1..n /\ parent[b] \in 0..(b - 1)
      BY <2>2 DEF Trees
    <3>2. seen[parent[b]] = "content"
      BY <3>1, <1>1
    <3> QED BY <3>2, <2>2 DEF Fit
  <2> QED BY <2>1, <2>2
<1>2. \A b \in Nat : P(b)
  <2> HIDE DEF P
  <2> QED BY <1>1, GeneralNatInduction, Isa
<1> QED BY <1>2
=============================================================================
