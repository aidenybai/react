--------------------------- MODULE EffectsProofs ---------------------------
EXTENDS Effects, TLAPS

ASSUME CountNat == Count \in Nat

Inv ==
    /\ TypeOK
    /\ FreshIsCurrent
    /\ CleanupsFirst
    /\ OneAtATime
    /\ ChildrenFirst
    /\ PassiveLast
    /\ LayoutAfterInsertion

LEMMA WantedType == \A kind \in Kinds, node \in Node : Wanted(kind, node) \in Deps \cup {None}
  BY DEF Wanted, Node, Deps, None

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY CountNat, WantedType DEF Init, Inv, TypeOK, FreshIsCurrent, CleanupsFirst, OneAtATime, ChildrenFirst,
      PassiveLast, LayoutAfterInsertion, Node, Modes, Deps, None, Nobody, Comps
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE CountNat
  <2>1. CASE Commit
    BY <2>1 DEF Commit, Inv, TypeOK, FreshIsCurrent, CleanupsFirst, OneAtATime, ChildrenFirst,
        PassiveLast, LayoutAfterInsertion
  <2>2. ASSUME NEW kind \in Kinds, NEW c \in Comps, Stop(kind, c) PROVE Inv'
    <3>1. /\ tree' = tree
          /\ fresh' = fresh
          /\ running[kind][c] # None
          /\ running[kind][c] # Wanted(kind, tree[c])
          /\ running'[kind][c] = None
          /\ \A k \in Kinds, d \in Comps :
                 k # kind \/ d # c => running'[k][d] = running[k][d]
      BY <2>2 DEF Stop, Stale, Inv, TypeOK
    <3>2. c \in Nat /\ c # Nobody
      BY DEF Comps, Nobody
    <3>3. <<kind, c>> \notin fresh
      BY <3>1 DEF Inv, FreshIsCurrent
    <3>4. \A k \in Kinds, d \in Comps : Stale(k, d)' => Stale(k, d)
      BY <3>1 DEF Stale
    <3>5. TypeOK'
      BY <2>2 DEF Stop, Inv, TypeOK, Deps, None
    <3>6. FreshIsCurrent'
      BY <3>1, <3>3 DEF Inv, FreshIsCurrent
    <3>7. CleanupsFirst'
      BY <3>1, <3>4 DEF Inv, CleanupsFirst, Kinds
    <3>8. OneAtATime'
      BY <2>2, <3>1 DEF Stop, OneAtATime, Missing
    <3>9. ChildrenFirst'
      BY <3>1 DEF Inv, ChildrenFirst
    <3>10. PassiveLast'
      BY <3>1 DEF Inv, PassiveLast, Settled, Kinds
    <3>11. LayoutAfterInsertion'
      BY <3>1 DEF Inv, LayoutAfterInsertion, Settled, Kinds
    <3> QED BY <3>5, <3>6, <3>7, <3>8, <3>9, <3>10, <3>11 DEF Inv
  <2>3. ASSUME NEW kind \in Kinds, NEW c \in Comps, Start(kind, c) PROVE Inv'
    <3>1. /\ tree' = tree
          /\ fresh' = fresh \cup {<<kind, c>>}
          /\ Wanted(kind, tree[c]) # None
          /\ running'[kind][c] = Wanted(kind, tree[c])
          /\ \A k \in Kinds, d \in Comps :
                 k # kind \/ d # c => running'[k][d] = running[k][d]
      BY <2>3 DEF Start, Missing, Inv, TypeOK
    <3>2. \A k \in Kinds, d \in Comps : Stale(k, d)' => Stale(k, d)
      BY <3>1 DEF Stale
    <3>3. \A k \in Kinds, d \in Comps :
             running[k][d] = Wanted(k, tree[d]) => running'[k][d] = Wanted(k, tree'[d])
      BY <3>1
    <3>4. TypeOK'
      BY <2>3, WantedType DEF Start, Inv, TypeOK, Nobody
    <3>5. FreshIsCurrent'
      BY <3>1 DEF Inv, FreshIsCurrent
    <3>6. CleanupsFirst'
      BY <2>3, <3>1, <3>2 DEF Start, Inv, CleanupsFirst, Kinds
    <3>7. OneAtATime'
      BY <2>3 DEF Start, OneAtATime
    <3>8. ChildrenFirst'
      BY <2>3, <3>1, <3>3 DEF Start, Inv, ChildrenFirst
    <3>9. PassiveLast'
      BY <2>3, <3>1, <3>3 DEF Start, Earlier, Inv, PassiveLast, Settled, Kinds
    <3>10. LayoutAfterInsertion'
      BY <2>3, <3>1, <3>3 DEF Start, Earlier, Inv, LayoutAfterInsertion, Settled, Kinds
    <3> QED BY <3>4, <3>5, <3>6, <3>7, <3>8, <3>9, <3>10 DEF Inv
  <2>4. CASE UNCHANGED vars
    BY <2>4 DEF vars, Inv, TypeOK, FreshIsCurrent, CleanupsFirst, OneAtATime, ChildrenFirst,
        PassiveLast, LayoutAfterInsertion, Stale, Missing, Settled
  <2> QED BY <2>1, <2>2, <2>3, <2>4 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

(* After the effects of a commit, exactly those of the visible components run, with its values. *)
THEOREM Quiet == Spec => []HiddenIsQuiet
<1>1. Inv => HiddenIsQuiet
  BY DEF Inv, TypeOK, Node, Modes, HiddenIsQuiet, Settled, Wanted, Kinds
<1> QED BY <1>1, Safety, PTL
=============================================================================
