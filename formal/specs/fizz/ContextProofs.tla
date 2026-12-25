---------------------------- MODULE ContextProofs ----------------------------
(* For any number of contexts and nodes, a task reads the values that it saw when it started. *)
EXTENDS Context, TLAPS

Inv == TypeOK /\ ViewsNest /\ ReadsItsView

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, ViewsNest, ReadsItsView, View, Nodes, Defaults
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv
  <2>1. ASSUME NEW context \in Contexts, Push(context) PROVE Inv'
    <3> DEFINE n == Len(parents)
    <3>1. TypeOK'
      BY <2>1 DEF Push, TypeOK, Nodes
    <3>2. \A node \in 0..n : View(node)' = View(node)
      BY <2>1 DEF Push, TypeOK, Nodes, View, Defaults
    <3>3. current' = [View(active) EXCEPT ![context] = n + 1]
      BY <2>1 DEF Push, ReadsItsView
    <3>4. /\ parents'[n + 1] = active /\ owners'[n + 1] = context
          /\ hidden'[n + 1] = View(active)[context] /\ views'[n + 1] = current'
      BY <2>1 DEF Push, TypeOK, ReadsItsView
    <3>5. active \in 0..n /\ n \in Nat /\ Nodes' = 1..(n + 1)
      BY <2>1 DEF Push, TypeOK, Nodes
    <3>6. ViewsNest'
      <4> SUFFICES ASSUME NEW node \in Nodes'
                   PROVE  /\ views'[node] = [View(parents[node])' EXCEPT ![owners'[node]] = node]
                          /\ hidden'[node] = View(parents[node])'[owners'[node]]
        BY DEF ViewsNest
      <4>1. CASE node = n + 1
        BY <4>1, <3>2, <3>3, <3>4, <3>5 DEF View
      <4>2. CASE node \in 1..n
        <5>1. /\ parents'[node] = parents[node] /\ owners'[node] = owners[node]
              /\ hidden'[node] = hidden[node] /\ views'[node] = views[node]
          BY <2>1, <4>2 DEF Push, TypeOK
        <5>2. parents[node] \in 0..n
          BY <4>2, <3>5 DEF TypeOK, Nodes
        <5>3. View(parents[node])' = View(parents[node])
          BY <5>1, <5>2, <2>1 DEF Push, TypeOK, View, Defaults
        <5> QED BY <4>2, <5>1, <5>3 DEF ViewsNest, Nodes
      <4> QED BY <3>5, <4>1, <4>2
    <3>7. ReadsItsView'
      BY <2>1, <3>4, <3>5 DEF Push, ReadsItsView, View
    <3> QED BY <3>1, <3>6, <3>7
  <2>2. CASE Pop
    <3>1. active \in Nodes
      BY <2>2 DEF Pop, TypeOK, Nodes
    <3>2. View(parents[active]) \in [Contexts -> Nat]
      BY <3>1 DEF TypeOK, View, Nodes, Defaults
    <3>3. owners[active] \in Contexts
      BY <3>1 DEF TypeOK, Nodes
    <3>4. current = [View(parents[active]) EXCEPT ![owners[active]] = active]
      BY <3>1 DEF ReadsItsView, View, ViewsNest, Nodes
    <3>5. current' = View(parents[active])
      BY <2>2, <3>1, <3>2, <3>3, <3>4 DEF Pop, ViewsNest
    <3>6. TypeOK'
      BY <2>2, <3>1, <3>2, <3>5 DEF Pop, TypeOK, Nodes
    <3>7. ViewsNest' /\ ReadsItsView'
      BY <2>2, <3>5 DEF Pop, ViewsNest, ReadsItsView, View, Nodes, Defaults
    <3> QED BY <3>6, <3>7
  <2>3. ASSUME NEW node \in 0..Len(parents), Switch(node) PROVE Inv'
    <3>1. View(node) \in [Contexts -> Nat]
      BY DEF TypeOK, View, Defaults
    <3>2. TypeOK'
      BY <2>3, <3>1 DEF Switch, TypeOK, Nodes
    <3>3. ViewsNest' /\ ReadsItsView'
      BY <2>3 DEF Switch, ViewsNest, ReadsItsView, View, Nodes, Defaults
    <3> QED BY <3>2, <3>3
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars, TypeOK, ViewsNest, ReadsItsView, View, Nodes, Defaults
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
