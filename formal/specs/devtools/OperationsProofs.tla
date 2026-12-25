-------------------------- MODULE OperationsProofs --------------------------
EXTENDS Operations, TLAPS

ASSUME LimitType == Limit \in Nat

Any == SUBSET UNION Trees
Message == [removed : Any, added : Any]

(* `trees` are the trees of the commits, from the one of the store to the last. *)
Linked ==
    \E trees \in Seq(Any) :
        /\ Len(trees) = Len(wire) + 1
        /\ trees[1] = store
        /\ trees[Len(trees)] = page
        /\ \A k \in 1..Len(wire) : wire[k] = Change(trees[k], trees[k + 1])

Inv ==
    /\ page \in Any
    /\ store \in Any
    /\ wire \in Seq(Message)
    /\ connected \in BOOLEAN
    /\ Linked

LEMMA ApplyChange ==
    ASSUME NEW old, NEW new
    PROVE  Apply(old, Change(old, new)) = new
BY DEF Apply, Change

LEMMA ChangeType ==
    ASSUME NEW old \in Any, NEW new \in Any
    PROVE  Change(old, new) \in Message
BY DEF Change, Any, Message

LEMMA AppendLinked ==
    ASSUME Linked, page \in Any, store \in Any, wire \in Seq(Message), store' = store,
           page' \in Any, wire' = Append(wire, Change(page, page'))
    PROVE  Linked'
<1>1. PICK trees \in Seq(Any) :
        /\ Len(trees) = Len(wire) + 1
        /\ trees[1] = store
        /\ trees[Len(trees)] = page
        /\ \A k \in 1..Len(wire) : wire[k] = Change(trees[k], trees[k + 1])
  BY DEF Linked
<1> DEFINE more == Append(trees, page')
<1>2. more \in Seq(Any) /\ Len(more) = Len(trees) + 1 /\ Len(wire') = Len(wire) + 1
  BY <1>1
<1>3. \A k \in 1..Len(trees) : more[k] = trees[k]
  BY <1>1
<1>4. more[Len(more)] = page'
  BY <1>1
<1>5. ASSUME NEW k \in 1..Len(wire') PROVE wire'[k] = Change(more[k], more[k + 1])
  <2>1. CASE k <= Len(wire)
    <3>1. wire'[k] = wire[k] /\ k \in 1..Len(wire) /\ k + 1 \in 1..Len(trees) /\ k \in 1..Len(trees)
      BY <2>1, <1>1, <1>2
    <3> QED BY <3>1, <1>1, <1>3
  <2>2. CASE k = Len(wire) + 1
    <3>1. wire'[k] = Change(page, page') /\ k = Len(trees) /\ k + 1 = Len(more)
      BY <2>2, <1>1, <1>2
    <3> QED BY <3>1, <1>1, <1>2, <1>3, <1>4
  <2> QED BY <2>1, <2>2, <1>2
<1>6. more[1] = store'
  BY <1>1, <1>3
<1> HIDE DEF more
<1> QED BY <1>1, <1>2, <1>4, <1>5, <1>6 DEF Linked

THEOREM Safety == Spec => []Arrives
<1>0. Inv => Arrives
  BY DEF Inv, Linked, Arrives
<1>1. Init => Inv
  <2> SUFFICES ASSUME Init PROVE Inv
    OBVIOUS
  <2>1. {} \in Any /\ page \in Any /\ store = {}
    BY DEF Init, Any
  <2>2. CASE page = {}
    <3>1. wire = <<>> /\ <<page>> \in Seq(Any)
      BY <2>1, <2>2 DEF Init
    <3>2. Linked
      BY <2>1, <2>2, <3>1 DEF Linked
    <3> QED BY <2>1, <3>1, <3>2 DEF Init, Inv
  <2>3. CASE page # {}
    <3> DEFINE trees == <<{}, page>>
    <3>1. wire = <<Change({}, page)>> /\ trees \in Seq(Any) /\ Len(trees) = 2
      BY <2>1, <2>3 DEF Init
    <3>2. wire \in Seq(Message) /\ Len(wire) = 1
      BY <2>1, <3>1, ChangeType
    <3>3. wire[1] = Change(trees[1], trees[2]) /\ trees[1] = store /\ trees[2] = page
      BY <2>1, <3>1
    <3>4. Linked
      BY <3>1, <3>2, <3>3 DEF Linked
    <3> QED BY <2>1, <3>2, <3>4 DEF Init, Inv
  <2> QED BY <2>2, <2>3
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>0. {} \in Any /\ Trees \subseteq Any
    BY DEF Any
  <2>1. ASSUME NEW new \in Trees, Commit(new) PROVE Inv'
    <3>1. CASE new # page
      <4>1. wire' = Append(wire, Change(page, page')) /\ page' \in Any /\ store' = store
        BY <2>0, <2>1, <3>1 DEF Commit
      <4>2. Linked'
        BY <4>1, AppendLinked DEF Inv
      <4>3. wire' \in Seq(Message)
        BY <4>1, ChangeType DEF Inv
      <4> QED BY <2>1, <4>1, <4>2, <4>3 DEF Commit, Inv
    <3>2. CASE new = page
      BY <2>1, <3>2 DEF Commit, Inv, Linked
    <3> QED BY <3>1, <3>2
  <2>2. ASSUME NEW new \in Trees, Filter(new) PROVE Inv'
    <3>1. wire' = Append(wire, Change(page, page')) /\ page' \in Any /\ store' = store
      BY <2>0, <2>2 DEF Filter
    <3>2. Linked'
      BY <2>2, <3>1, AppendLinked DEF Filter, Inv
    <3>3. wire' \in Seq(Message)
      BY <3>1, ChangeType DEF Inv
    <3> QED BY <2>2, <3>1, <3>2, <3>3 DEF Filter, Inv
  <2>3. CASE Connect
    BY <2>3 DEF Connect, Inv, Linked
  <2>4. CASE Receive
    <3>1. connected /\ wire # <<>> /\ wire' = Tail(wire) /\ page' = page /\ connected' = connected
      BY <2>4 DEF Receive, Inv
    <3>2. PICK trees \in Seq(Any) :
            /\ Len(trees) = Len(wire) + 1
            /\ trees[1] = store
            /\ trees[Len(trees)] = page
            /\ \A k \in 1..Len(wire) : wire[k] = Change(trees[k], trees[k + 1])
      BY <3>1 DEF Inv, Linked
    <3>3. Len(wire) >= 1 /\ Len(trees) >= 2 /\ Head(wire) = wire[1]
      BY <3>1, <3>2 DEF Inv
    <3>4. store' = trees[2]
      BY <2>4, <3>2, <3>3, ApplyChange DEF Receive
    <3> DEFINE rest == Tail(trees)
    <3>5. /\ rest \in Seq(Any)
          /\ Len(rest) = Len(wire')  + 1
          /\ \A k \in 1..Len(rest) : rest[k] = trees[k + 1]
          /\ wire' \in Seq(Message)
          /\ Len(wire') = Len(wire) - 1
          /\ \A k \in 1..Len(wire') : wire'[k] = wire[k + 1]
      BY <3>1, <3>2, <3>3 DEF Inv
    <3> HIDE DEF rest
    <3>6. \A k \in 1..Len(wire') : wire'[k] = Change(rest[k], rest[k + 1])
      <4> SUFFICES ASSUME NEW k \in 1..Len(wire') PROVE wire'[k] = Change(rest[k], rest[k + 1])
        OBVIOUS
      <4>1. k + 1 \in 1..Len(wire) /\ k \in 1..Len(rest) /\ k + 1 \in 1..Len(rest)
        BY <3>5, <3>3, <3>2 DEF Inv
      <4> QED BY <4>1, <3>2, <3>5
    <3>7. rest[1] = store' /\ rest[Len(rest)] = page'
      BY <3>1, <3>2, <3>3, <3>4, <3>5 DEF Inv
    <3>8. store' \in Any
      BY <3>2, <3>3, <3>4
    <3>9. Linked'
      BY <3>5, <3>6, <3>7 DEF Linked
    <3> QED BY <3>1, <3>5, <3>8, <3>9 DEF Inv
  <2>5. CASE UNCHANGED vars
    BY <2>5 DEF vars, Inv, Linked
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5 DEF Next
<1> QED BY <1>0, <1>1, <1>2, PTL DEF Spec
=============================================================================
