--------------------------- MODULE StoreTreeProofs ---------------------------
EXTENDS StoreTree, TLAPS, FiniteSetTheorems

ASSUME ConstantTypes == Roots \subseteq Ids /\ IsFiniteSet(Roots)

Inv == TypeOK /\ Forest

LEMMA InsertForest ==
    ASSUME NEW tree \in Seq(Node), IsForest(tree),
           NEW i \in DOMAIN tree, NEW end \in i..Len(tree), IsEnd(tree, i, end),
           NEW id \in Ids, id \notin Used(tree), id \notin Roots,
           NEW new, new = Insert(tree, end + 1, [id |-> id, depth |-> tree[i].depth + 1])
    PROVE  /\ new \in Seq(Node)
           /\ IsForest(new)
           /\ Used(new) = Used(tree) \cup {id}
<1> DEFINE node == [id |-> id, depth |-> tree[i].depth + 1]
           place == end + 1
<1>1. /\ Len(tree) \in Nat
      /\ DOMAIN tree = 1..Len(tree)
      /\ i \in 1..Len(tree)
      /\ place \in 2..(Len(tree) + 1)
      /\ node \in Node
      /\ \A k \in 1..Len(tree) : tree[k] \in Node /\ tree[k].id \in Ids /\ tree[k].depth \in Nat
  BY DEF Node
<1>2. new = [k \in 1..(Len(tree) + 1) |->
               IF k < place THEN tree[k] ELSE IF k = place THEN node ELSE tree[k - 1]]
  BY DEF Insert
<1>3. new \in Seq(Node) /\ Len(new) = Len(tree) + 1 /\ DOMAIN new = 1..(Len(tree) + 1)
  BY <1>1, <1>2
<1>4. /\ \A k \in 1..(place - 1) : new[k] = tree[k]
      /\ new[place] = node
      /\ \A k \in (place + 1)..(Len(tree) + 1) : new[k] = tree[k - 1]
  BY <1>1, <1>2
<1>5. \A k \in DOMAIN tree : tree[k].id # id
  BY DEF Used
<1>6. \A a, b \in DOMAIN new : new[a].id = new[b].id => a = b
  <2> DEFINE From(k) == IF k < place THEN k ELSE k - 1
  <2>1. \A k \in DOMAIN new : k # place => From(k) \in DOMAIN tree /\ new[k] = tree[From(k)]
    BY <1>1, <1>3, <1>4
  <2>2. \A k \in DOMAIN new : new[k].id = id <=> k = place
    BY <2>1, <1>1, <1>3, <1>4, <1>5
  <2>3. \A a, b \in DOMAIN tree : tree[a].id = tree[b].id => a = b
    BY DEF IsForest
  <2> SUFFICES ASSUME NEW a \in DOMAIN new, NEW b \in DOMAIN new, new[a].id = new[b].id
               PROVE  a = b
    OBVIOUS
  <2>4. CASE a = place \/ b = place
    BY <2>4, <2>2
  <2>5. CASE a # place /\ b # place
    <3>1. From(a) = From(b)
      BY <2>5, <2>1, <2>3
    <3> QED BY <3>1, <2>5, <1>1, <1>3
  <2> QED BY <2>4, <2>5
<1>7. \A a \in DOMAIN new : new[a].depth = 0 <=> new[a].id \in Roots
  BY <1>1, <1>3, <1>4 DEF IsForest
<1>8. new[1].depth = 0
  BY <1>1, <1>3, <1>4 DEF IsForest
<1>9. ASSUME NEW a \in 1..(Len(new) - 1) PROVE new[a + 1].depth <= new[a].depth + 1
  <2>1. CASE a < place - 1
    BY <2>1, <1>1, <1>3, <1>4 DEF IsForest
  <2>2. CASE a = place - 1
    <3>1. tree[end].depth >= tree[i].depth
      BY <1>1 DEF IsEnd
    <3> QED BY <2>2, <3>1, <1>1, <1>3, <1>4
  <2>3. CASE a = place
    <3>1. tree[end + 1].depth <= tree[i].depth
      BY <2>3, <1>1, <1>3 DEF IsEnd
    <3> QED BY <2>3, <3>1, <1>1, <1>3, <1>4
  <2>4. CASE a > place
    <3>1. new[a] = tree[a - 1] /\ new[a + 1] = tree[a] /\ a - 1 \in 1..(Len(tree) - 1)
      BY <2>4, <1>1, <1>3, <1>4
    <3> QED BY <3>1, <1>1 DEF IsForest
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <1>1, <1>3
<1>10. Used(new) = Used(tree) \cup {id}
  <2>1. ASSUME NEW x \in Used(new) PROVE x \in Used(tree) \cup {id}
    BY <1>1, <1>3, <1>4 DEF Used
  <2>2. ASSUME NEW k \in DOMAIN tree PROVE tree[k].id \in Used(new)
    <3>1. CASE k < place
      BY <3>1, <1>1, <1>3, <1>4 DEF Used
    <3>2. CASE k >= place
      <4>1. k + 1 \in DOMAIN new /\ new[k + 1] = tree[k]
        BY <3>2, <1>1, <1>3, <1>4
      <4> QED BY <4>1 DEF Used
    <3> QED BY <3>1, <3>2, <1>1
  <2>3. id \in Used(new)
    BY <1>1, <1>3, <1>4 DEF Used
  <2> QED BY <2>1, <2>2, <2>3 DEF Used
<1> QED BY <1>3, <1>6, <1>7, <1>8, <1>9, <1>10 DEF IsForest

LEMMA CutForest ==
    ASSUME NEW tree \in Seq(Node), IsForest(tree),
           NEW i \in DOMAIN tree, tree[i].depth > 0,
           NEW end \in i..Len(tree), IsEnd(tree, i, end),
           NEW new, new = Cut(tree, i, end)
    PROVE  new \in Seq(Node) /\ IsForest(new)
<1> DEFINE size == end + 1 - i
<1>1. /\ Len(tree) \in Nat
      /\ DOMAIN tree = 1..Len(tree)
      /\ i \in 1..Len(tree)
      /\ size \in 1..Len(tree)
      /\ \A k \in 1..Len(tree) : tree[k] \in Node /\ tree[k].depth \in Nat
  BY DEF Node
<1>2. i > 1
  BY <1>1 DEF IsForest
<1>3. new = [k \in 1..(Len(tree) - size) |-> IF k < i THEN tree[k] ELSE tree[k + size]]
  BY DEF Cut
<1>4. new \in Seq(Node) /\ Len(new) = Len(tree) - size /\ DOMAIN new = 1..(Len(tree) - size)
  BY <1>1, <1>2, <1>3
<1>5. \A k \in DOMAIN new : new[k] = IF k < i THEN tree[k] ELSE tree[k + size]
  BY <1>3, <1>4
<1>6. \A a, b \in DOMAIN new : new[a].id = new[b].id => a = b
  BY <1>1, <1>4, <1>5 DEF IsForest
<1>7. \A a \in DOMAIN new : new[a].depth = 0 <=> new[a].id \in Roots
  BY <1>1, <1>4, <1>5 DEF IsForest
<1>8. new # <<>> => new[1].depth = 0
  BY <1>1, <1>2, <1>4, <1>5 DEF IsForest
<1>9. ASSUME NEW a \in 1..(Len(new) - 1) PROVE new[a + 1].depth <= new[a].depth + 1
  <2>1. CASE a < i - 1
    BY <2>1, <1>1, <1>4, <1>5 DEF IsForest
  <2>2. CASE a = i - 1
    <3>1. new[a] = tree[i - 1] /\ new[a + 1] = tree[end + 1] /\ end < Len(tree)
      BY <2>2, <1>1, <1>2, <1>4, <1>5
    <3>2. tree[end + 1].depth <= tree[i].depth
      BY <3>1 DEF IsEnd
    <3>3. tree[i].depth <= tree[i - 1].depth + 1
      <4>1. i - 1 \in 1..(Len(tree) - 1) /\ (i - 1) + 1 = i
        BY <1>1, <1>2
      <4> QED BY <4>1 DEF IsForest
    <3>4. end + 1 \in 1..Len(tree) /\ i - 1 \in 1..Len(tree)
      BY <3>1, <1>1, <1>2
    <3> QED BY <3>1, <3>2, <3>3, <3>4, <1>1
  <2>3. CASE a >= i
    <3>1. /\ new[a] = tree[a + size] /\ new[a + 1] = tree[(a + size) + 1]
          /\ a + size \in 1..(Len(tree) - 1)
      BY <2>3, <1>1, <1>4, <1>5
    <3> QED BY <3>1 DEF IsForest
  <2> QED BY <2>1, <2>2, <2>3, <1>1, <1>4
<1> QED BY <1>4, <1>6, <1>7, <1>8, <1>9 DEF IsForest

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  <2> SUFFICES ASSUME Init PROVE Inv
    OBVIOUS
  <2>1. Cardinality(Roots) \in Nat
    BY ConstantTypes, FS_CardinalityType
  <2>2. all \in Seq([id : Roots, depth : {0}])
    BY <2>1 DEF Init
  <2>3. all \in Seq(Node)
    BY <2>2, ConstantTypes DEF Node
  <2> QED BY <2>3 DEF Init, Inv, TypeOK, Forest
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv, TypeOK, Forest
  <2>1. ASSUME NEW i \in DOMAIN all, NEW id \in Ids, NEW closed \in BOOLEAN, Mount(i, id, closed)
        PROVE  Inv'
    <3>1. PICK end \in i..Len(all) :
            /\ IsEnd(all, i, end)
            /\ all' = Insert(all, end + 1, [id |-> id, depth |-> all[i].depth + 1])
      BY <2>1 DEF Mount
    <3>2. id \notin Used(all) /\ id \notin Roots
      BY <2>1 DEF Mount
    <3>3. all' \in Seq(Node) /\ IsForest(all') /\ Used(all') = Used(all) \cup {id}
      BY <3>1, <3>2, InsertForest
    <3> QED BY <2>1, <3>3 DEF Mount
  <2>2. ASSUME NEW i \in DOMAIN all, Unmount(i) PROVE Inv'
    <3>1. PICK end \in i..Len(all) : IsEnd(all, i, end) /\ all' = Cut(all, i, end)
      BY <2>2 DEF Unmount
    <3>2. all' \in Seq(Node) /\ IsForest(all')
      BY <2>2, <3>1, CutForest DEF Unmount
    <3> QED BY <2>2, <3>2 DEF Unmount
  <2>3. CASE Reorder
    <3>1. all' \in Seq(Node)
      BY <2>3 DEF Reorder
    <3>2. Used(all) \subseteq Used(all')
      <4> SUFFICES ASSUME NEW i \in DOMAIN all PROVE all[i].id \in Used(all')
        BY DEF Used
      <4>1. PICK j \in DOMAIN all : all'[j] = all[i]
        BY <2>3 DEF Reorder
      <4>2. DOMAIN all' = DOMAIN all
        BY <2>3 DEF Reorder
      <4> QED BY <4>1, <4>2 DEF Used
    <3> QED BY <2>3, <3>1, <3>2 DEF Reorder
  <2>4. ASSUME NEW i \in DOMAIN all, Collapse(i) PROVE Inv'
    BY <2>4 DEF Collapse, Used
  <2>5. ASSUME NEW i \in DOMAIN all, Expand(i) PROVE Inv'
    BY <2>5 DEF Expand
  <2>6. CASE UNCHANGED vars
    BY <2>6 DEF vars
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
