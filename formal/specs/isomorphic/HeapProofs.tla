----------------------------- MODULE HeapProofs -----------------------------
EXTENDS Heap, NaturalsInduction, TLAPS

LEMMA BeforeIsTransitive ==
    ASSUME NEW a \in Node, NEW b \in Node, NEW c \in Node, Before(a, b), Before(b, c)
    PROVE  Before(a, c)
<1>1. /\ a[1] \in Int /\ b[1] \in Int /\ c[1] \in Int
      /\ a[2] \in Nat /\ b[2] \in Nat /\ c[2] \in Nat
  BY Types DEF Node
<1> QED BY <1>1 DEF Before

(* By induction over the places: each parent has a smaller place. *)
LEMMA LeastIsFirst ==
    ASSUME NEW h \in Seq(Node), Ordered(h)
    PROVE  \A n \in 2..Len(h) : Before(h[1], h[n])
<1> DEFINE P(n) == n \in 2..Len(h) => Before(h[1], h[n])
<1>1. \A n \in Nat : (\A m \in 0..(n - 1) : P(m)) => P(n)
  <2> SUFFICES ASSUME NEW n \in Nat, \A m \in 0..(n - 1) : P(m), n \in 2..Len(h)
               PROVE  Before(h[1], h[n])
    OBVIOUS
  <2>1. Before(h[n \div 2], h[n])
    BY DEF Ordered
  <2>2. n \div 2 \in 1..(n - 1) /\ Len(h) \in Nat
    <3>1. n >= 2 /\ Len(h) \in Nat
      OBVIOUS
    <3>2. n \div 2 \in Int /\ 2 * (n \div 2) <= n /\ n < 2 * (n \div 2) + 2
      BY <3>1, Z3
    <3> QED BY <3>1, <3>2
  <2>3. CASE n \div 2 = 1
    BY <2>1, <2>3
  <2>4. CASE n \div 2 # 1
    <3>1. n \div 2 \in 2..Len(h) /\ n \div 2 \in 0..(n - 1)
      BY <2>2, <2>4
    <3>2. Before(h[1], h[n \div 2])
      BY <3>1
    <3>3. h[1] \in Node /\ h[n \div 2] \in Node /\ h[n] \in Node
      BY <3>1
    <3> QED BY <2>1, <3>2, <3>3, BeforeIsTransitive
  <2> QED BY <2>3, <2>4
<1> HIDE DEF P
<1>2. \A n \in Nat : P(n)
  <2> DEFINE Q(n) == \A m \in 0..n : P(m)
  <2>1. Q(0)
    BY <1>1
  <2>2. ASSUME NEW n \in Nat, Q(n) PROVE Q(n + 1)
    <3>1. P(n + 1)
      BY <1>1, <2>2
    <3> QED BY <2>2, <3>1
  <2> HIDE DEF Q
  <2>3. \A n \in Nat : Q(n)
    BY <2>1, <2>2, NatInduction, Isa
  <2> QED BY <2>3 DEF Q
<1> QED BY <1>2 DEF P

(* The array after a push or a pop is a sequence. *)
LEMMA HoldsSeq ==
    ASSUME NEW nodes \in SUBSET Node, NEW count \in Nat, Holds(nodes, count)
    PROVE  heap' \in Seq(Node) /\ Len(heap') = count
BY DEF Holds

LEMMA NodesType == ASSUME NEW h \in Seq(Node) PROVE Nodes(h) \subseteq Node
BY DEF Nodes

Inv == TypeOK /\ IsHeap /\ TakesLeast

THEOREM Safety == Spec => [](Inv /\ FirstIsLeast)
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, IsHeap, Ordered, Distinct, TakesLeast
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW time \in Times, Push(time) PROVE Inv'
    <3>1. made + 1 \in Nat /\ Len(heap) + 1 \in Nat /\ <<time, made + 1>> \in Node
      BY Types DEF Inv, TypeOK, Node
    <3>2. Nodes(heap) \cup {<<time, made + 1>>} \subseteq Node
      BY <3>1, NodesType DEF Inv, TypeOK
    <3>3. heap' \in Seq(Node)
      BY <2>1, <3>1, <3>2, HoldsSeq DEF Push
    <3> QED BY <2>1, <3>1, <3>3 DEF Inv, TypeOK, IsHeap, TakesLeast, Push, Holds
  <2>2. CASE Pop
    <3>0. heap \in Seq(Node) /\ Len(heap) - 1 \in Nat /\ Nodes(heap) \ {heap[1]} \subseteq Node
      BY <2>2, NodesType DEF Inv, TypeOK, Pop
    <3>1. TypeOK' /\ IsHeap' /\ Len(heap') = Len(heap) - 1
      BY <2>2, <3>0, HoldsSeq DEF Inv, TypeOK, Pop, IsHeap, Holds
    <3>2. ASSUME NEW n \in 1..Len(heap') PROVE Before(heap[1], heap'[n])
      <4>1. heap'[n] \in Nodes(heap) \ {heap[1]}
        BY <2>2, <3>1, <3>2 DEF Pop, Holds, Nodes
      <4>2. PICK m \in 1..Len(heap) : heap'[n] = heap[m] /\ m # 1
        BY <4>1 DEF Nodes
      <4>3. m \in 2..Len(heap)
        BY <4>2 DEF Inv, TypeOK
      <4> QED BY <4>2, <4>3, LeastIsFirst DEF Inv, TypeOK, IsHeap
    <3> QED BY <2>2, <3>1, <3>2 DEF Inv, TakesLeast, Pop
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars, Inv, TypeOK, IsHeap, TakesLeast
  <2> QED BY <2>1, <2>2, <2>3 DEF Next
<1>3. Inv => FirstIsLeast
  BY LeastIsFirst DEF Inv, TypeOK, IsHeap, FirstIsLeast
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Spec
=============================================================================
