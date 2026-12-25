--------------------------- MODULE PlacementProofs ---------------------------
(* For lists of any length. *)
EXTENDS Placement, TLAPS

ASSUME CountType == Count \in Nat /\ Before \in Nat

Rendering ==
    /\ \A child \in stays : child < next /\ 0 < from[child] /\ from[child] <= last
    /\ last = 0 \/ \E child \in stays : last = from[child]
    /\ (\A a, b \in Child : a < b => 0 < from[a] /\ from[a] < from[b])
        => \A child \in Child : child < next /\ from[child] # 0 => child \in stays

HasPlace(child) == child \in stays \/ child < next

Committing ==
    /\ \A a, b \in Child :
         a < b /\ HasPlace(a) /\ HasPlace(b) => <<a, b>> \in order /\ <<b, a>> \notin order
    /\ \A child \in stays : from[child] # 0

Inv ==
    /\ TypeOK
    /\ \A child \in Child : <<child, child>> \notin order
    /\ StaysInOrder
    /\ MovesNothingInOrder
    /\ phase = "start" => next = 1 /\ last = 0 /\ stays = {}
    /\ phase = "render" =>
         /\ Rendering
         /\ \A a, b \in Child : <<a, b>> \in order <=> (from[a] # 0 /\ from[a] < from[b])
    /\ phase = "commit" => Committing
    /\ EndsWithTheNewList

LEMMA Initial == Init => Inv
BY CountType DEF Init, Inv, TypeOK, StaysInOrder, MovesNothingInOrder, Rendering,
   EndsWithTheNewList, Child

LEMMA BeginStep == Inv /\ Begin => Inv'
<1> SUFFICES ASSUME Inv, Begin PROVE Inv'
  OBVIOUS
<1>1. TypeOK' /\ next = 1 /\ last = 0 /\ stays = {} /\ stays' = {} /\ next' = 1 /\ last' = 0
  BY CountType DEF Inv, TypeOK, Begin
<1>2. \A a, b \in Child : <<a, b>> \in order' <=> (from'[a] # 0 /\ from'[a] < from'[b])
  BY <1>1 DEF Begin
<1>3. \A child \in Child : <<child, child>> \notin order'
  BY <1>1, <1>2, CountType DEF TypeOK
<1>4. Rendering'
  BY <1>1, CountType DEF Rendering, Child
<1> QED
  BY <1>1, <1>2, <1>3, <1>4
  DEF Inv, Begin, StaysInOrder, MovesNothingInOrder, EndsWithTheNewList

LEMMA ReconcileStep == Inv /\ Reconcile => Inv'
<1> SUFFICES ASSUME Inv, Reconcile PROVE Inv'
  OBVIOUS
<1> USE CountType DEF Child
<1>1. next \in Child /\ next \in Int /\ next' = next + 1 /\ from' = from /\ phase' = "render"
  BY DEF Inv, TypeOK, Reconcile
<1>2. TypeOK'
  BY <1>1 DEF Inv, TypeOK, Reconcile
<1>3. StaysInOrder'
  BY <1>1 DEF Inv, TypeOK, Reconcile, StaysInOrder, Rendering
<1>4. Rendering'
  <2>1. (\A child \in stays : child < next /\ 0 < from[child] /\ from[child] <= last)'
    BY <1>1 DEF Inv, TypeOK, Reconcile, Rendering
  <2>2. (last = 0 \/ \E child \in stays : last = from[child])'
    BY <1>1 DEF Inv, TypeOK, Reconcile, Rendering
  <2>3. ASSUME \A a, b \in Child : a < b => 0 < from[a] /\ from[a] < from[b],
               NEW child \in Child, child < next + 1, from[child] # 0
        PROVE  child \in stays'
    <3>1. CASE child < next
      <4>1. Rendering /\ stays \subseteq stays'
        BY DEF Inv, Reconcile
      <4>2. child \in stays
        BY <2>3, <3>1, <4>1 DEF Rendering
      <4> QED BY <4>1, <4>2
    <3>2. CASE child = next
      <4>1. from[next] > last
        <5>1. from[next] \in Nat /\ from[next] # 0
          BY <1>1, <2>3, <3>2 DEF Inv, TypeOK
        <5>2. last = 0 \/ \E other \in stays : other < next /\ last = from[other]
          BY DEF Inv, Reconcile, Rendering
        <5>3. stays \subseteq Child
          BY DEF Inv, TypeOK
        <5> QED BY <1>1, <2>3, <5>1, <5>2, <5>3
      <4> QED BY <4>1, <3>2 DEF Reconcile
    <3> QED BY <1>1, <2>3, <3>1, <3>2
  <2> QED BY <1>1, <2>1, <2>2, <2>3 DEF Rendering
<1> QED
  BY <1>1, <1>2, <1>3, <1>4 DEF Inv, Reconcile, MovesNothingInOrder, EndsWithTheNewList

LEMMA CompleteStep == Inv /\ Complete => Inv'
<1> SUFFICES ASSUME Inv, Complete PROVE Inv'
  OBVIOUS
<1> USE CountType DEF Child
<1>1. TypeOK' /\ StaysInOrder'
  BY DEF Inv, TypeOK, Complete, StaysInOrder
<1>2. \A child \in Child : child < next
  BY DEF Inv, TypeOK, Complete
<1>3. MovesNothingInOrder'
  BY <1>2 DEF Inv, TypeOK, Complete, MovesNothingInOrder, Rendering
<1>4. Committing'
  <2>1. ASSUME NEW a \in Child, NEW b \in Child, a < b, HasPlace(a)', HasPlace(b)'
        PROVE  <<a, b>> \in order /\ <<b, a>> \notin order
    <3>1. a \in stays /\ b \in stays
      BY <2>1 DEF HasPlace, Complete
    <3>2. from[a] < from[b] /\ from[a] # 0 /\ from[a] \in Int /\ from[b] \in Int
      BY <2>1, <3>1 DEF Inv, TypeOK, StaysInOrder, Rendering, Complete
    <3> QED BY <3>1, <3>2, <2>1 DEF Inv, Complete
  <2>2. \A child \in stays : from[child] # 0
    BY DEF Inv, TypeOK, Complete, Rendering
  <2> QED BY <2>1, <2>2 DEF Committing, Complete
<1> QED
  BY <1>1, <1>3, <1>4 DEF Inv, Complete, EndsWithTheNewList

LEMMA PlaceStep == Inv /\ Place => Inv'
<1> SUFFICES ASSUME Inv, Place PROVE Inv'
  OBVIOUS
<1> USE CountType DEF Child
<1>1. /\ next \in Child /\ next \in Int /\ next' = next + 1
      /\ from' = from /\ phase = "commit" /\ phase' = "commit" /\ stays' = stays
  BY DEF Inv, TypeOK, Place
<1>2. TypeOK'
  BY <1>1 DEF Inv, TypeOK, Place, InsertBefore, Append, Others
<1>3. \A child \in Child : <<child, child>> \notin order'
  BY <1>1 DEF Inv, Place, InsertBefore, Append, Others
<1>4. ASSUME NEW a \in Child, NEW b \in Child, a < b,
             a \in stays \/ a < next + 1, b \in stays \/ b < next + 1
      PROVE  <<a, b>> \in order' /\ <<b, a>> \notin order'
  <2>1. CASE a # next /\ b # next
    <3>1. <<a, b>> \in order /\ <<b, a>> \notin order
      <4>1. HasPlace(a) /\ HasPlace(b)
        BY <1>1, <1>4, <2>1 DEF HasPlace
      <4> QED BY <1>1, <1>4, <4>1 DEF Inv, Committing
    <3> QED
      BY <1>1, <2>1, <3>1 DEF Place, InsertBefore, Append, Others
  <2>2. CASE next \in stays
    <3>1. HasPlace(a) /\ HasPlace(b)
      BY <1>1, <1>4, <2>2 DEF HasPlace
    <3>2. order' = order
      BY <2>2 DEF Place
    <3> QED BY <1>1, <1>4, <3>1, <3>2 DEF Inv, Committing
  <2>3. CASE a = next /\ next \notin stays
    <3>1. b \in stays /\ next < b
      BY <1>1, <1>4, <2>3
    <3>2. PICK anchor \in Child : IsAnchor(anchor) /\ order' = InsertBefore(anchor)
      BY <1>1, <2>3, <3>1 DEF Place
    <3>3. anchor \in stays /\ anchor <= b
      BY <3>1, <3>2 DEF IsAnchor
    <3>4. anchor = b \/ (<<anchor, b>> \in order /\ <<b, anchor>> \notin order)
      BY <1>1, <3>1, <3>3 DEF Inv, Committing, HasPlace
    <3>5. <<anchor, anchor>> \notin order
      BY DEF Inv
    <3> QED
      BY <1>1, <1>4, <2>3, <3>1, <3>2, <3>4, <3>5 DEF InsertBefore, Others
  <2>4. CASE b = next /\ next \notin stays
    <3>1. a < next
      BY <1>4, <2>4
    <3>2. CASE \E anchor \in Child : IsAnchor(anchor) /\ order' = InsertBefore(anchor)
      <4>1. PICK anchor \in Child : IsAnchor(anchor) /\ order' = InsertBefore(anchor)
        BY <3>2
      <4>2. a < anchor /\ <<a, anchor>> \in order /\ <<anchor, a>> \notin order
        BY <1>1, <3>1, <4>1 DEF IsAnchor, Inv, Committing, HasPlace
      <4> QED
        BY <1>1, <1>4, <2>4, <4>1, <4>2 DEF InsertBefore, Others
    <3>3. CASE order' = Append
      BY <1>1, <1>4, <2>4, <3>1, <3>3 DEF Append, Others, Present
    <3> QED BY <2>4, <3>2, <3>3 DEF Place
  <2> QED BY <1>4, <2>1, <2>2, <2>3, <2>4
<1>5. Committing'
  BY <1>1, <1>4 DEF Committing, HasPlace, Inv
<1> QED
  BY <1>1, <1>2, <1>3, <1>5 DEF Inv, StaysInOrder, MovesNothingInOrder, EndsWithTheNewList

LEMMA FinishStep == Inv /\ Finish => Inv'
<1> SUFFICES ASSUME Inv, Finish PROVE Inv'
  OBVIOUS
<1>1. \A child \in Child : HasPlace(child)
  BY CountType DEF Inv, TypeOK, Finish, HasPlace, Child
<1> QED
  BY <1>1 DEF Inv, TypeOK, Finish, StaysInOrder, MovesNothingInOrder, EndsWithTheNewList,
     Committing

THEOREM Safety == Spec => [](EndsWithTheNewList /\ StaysInOrder /\ MovesNothingInOrder)
<1>1. Inv /\ UNCHANGED vars => Inv'
  BY DEF vars, Inv, TypeOK, StaysInOrder, MovesNothingInOrder, Rendering, Committing, HasPlace,
     EndsWithTheNewList
<1>2. Inv /\ [Next]_vars => Inv'
  BY <1>1, BeginStep, ReconcileStep, CompleteStep, PlaceStep, FinishStep DEF Next, Work
<1>3. Inv => EndsWithTheNewList /\ StaysInOrder /\ MovesNothingInOrder
  BY DEF Inv
<1> QED BY Initial, <1>2, <1>3, PTL DEF Spec
=============================================================================
