---------------------------- MODULE KindsProofs ----------------------------
EXTENDS Kinds, TLAPS

IsObject == MayChange \cup MayBeFrozen

(* What the compiler knows about the object of `v`. A copy of a frozen value has a place of its own. *)
Covers(v) ==
    holds[v] # NoObject =>
        /\ kinds[holds[v]] \in IsObject
        /\ holds[v] \in frozen => kinds[holds[v]] \in MayBeFrozen
        /\ \/ holds[v] \in sites[v]
           \/ /\ kinds[holds[v]] \in MayBeFrozen
              /\ \E s \in sites[v] : kinds[s] \in MayBeFrozen
Exact(v) ==
    ~isJoined /\ holds[v] # NoObject /\ holds[v] \notin frozen =>
        kinds[holds[v]] \in MayChange /\ sites[v] = {holds[v]}
(* Without branches, a place that `v` may have its value from made it, or an object that is gone. *)
Straight(v) ==
    ~isJoined => \A s \in sites[v] : \A u \in Var : holds[u] = s => holds[v] = s
ToldRight == told[1] => told[3] # "mutate" /\ (told[2] => told[3] = "mutate-frozen")

Inv ==
    /\ TypeOK
    /\ \A v \in Var : Covers(v) /\ Exact(v) /\ Straight(v)
    /\ \A v \in Var : \A s \in sites[v] : kinds[s] # Unknown
    /\ \A v \in Var : \A s \in savedSites[v] : savedKinds[s] # Unknown
    /\ ToldRight

----------------------------------------------------------------------------
(* The kinds are a semilattice, so the order in which branches meet doesn't matter. *)

THEOREM MergeIsSemilattice ==
    \A a, b, c \in Kind :
        /\ Merge(a, b) \in Kind
        /\ Merge(a, a) = a
        /\ Merge(a, b) = Merge(b, a)
        /\ Merge(Merge(a, b), c) = Merge(a, Merge(b, c))
  BY DEF Merge, Kind, MayChange

THEOREM MergeAllIsMerge ==
    ASSUME NEW K \in SUBSET Kind, NEW a \in Kind
    PROVE  /\ MergeAll({a}) = a
           /\ K # {} => MergeAll(K \cup {a}) = Merge(MergeAll(K), a)
  BY DEF Merge, MergeAll, Kind, MayChange

(* A kind only climbs, and at most four times: the compiler stops going around a loop. *)
Height(a) ==
    IF a = "primitive" THEN 0 ELSE IF a = "global" THEN 1 ELSE IF a = "mutable" THEN 2
    ELSE IF a \in {"context", "frozen"} THEN 3 ELSE 4
THEOREM MergeClimbs ==
    \A a, b \in Kind :
        /\ Height(a) \in 0..4
        /\ Merge(a, b) = a \/ Height(Merge(a, b)) > Height(a)
        /\ Merge(Merge(a, b), b) = Merge(a, b)
  BY DEF Merge, Height, Kind, MayChange

----------------------------------------------------------------------------

LEMMA KindOfSites ==
    ASSUME NEW v \in Var, TypeOK, \A s \in sites[v] : kinds[s] # Unknown
    PROVE  /\ KindOf(v) \in Kind
           /\ \A s \in sites[v] : kinds[s] \in MayBeFrozen => KindOf(v) \in MayBeFrozen
           /\ \A s \in sites[v] : kinds[s] \in IsObject => KindOf(v) \in IsObject
           /\ \A s \in sites[v] : KindOf(v) = "frozen" =>
                kinds[s] \in {"primitive", "global", "frozen"}
           /\ \A s \in sites[v] : sites[v] = {s} => KindOf(v) = kinds[s]
           /\ KindOf(v) \in MayBeFrozen /\ sites[v] # {} =>
                \E s \in sites[v] : kinds[s] \in MayBeFrozen
<1> DEFINE K == {kinds[s] : s \in sites[v]}
<1>1. K \subseteq Kind
  BY DEF TypeOK
<1>2. /\ MergeAll(K) \in Kind
      /\ \A k \in K : k \in MayBeFrozen => MergeAll(K) \in MayBeFrozen
      /\ \A k \in K : k \in IsObject => MergeAll(K) \in IsObject
      /\ \A k \in K : MergeAll(K) = "frozen" => k \in {"primitive", "global", "frozen"}
      /\ MergeAll(K) \in MayBeFrozen => \E k \in K : k \in MayBeFrozen
  BY <1>1 DEF MergeAll, Kind, MayBeFrozen, IsObject, MayChange
<1>3. \A s \in sites[v] : sites[v] = {s} => K = {kinds[s]}
  OBVIOUS
<1>4. \A k \in Kind : MergeAll({k}) = k
  BY MergeAllIsMerge
<1> QED BY <1>1, <1>2, <1>3, <1>4 DEF KindOf

(* What the compiler says about a variable is right for its object. *)
LEMMA KindOfObject ==
    ASSUME Inv, NEW v \in Var, holds[v] # NoObject
    PROVE  /\ sites[v] # {}
           /\ KindOf(v) \in IsObject
           /\ holds[v] \in frozen => KindOf(v) \in MayBeFrozen
           /\ KindOf(v) = "frozen" => kinds[holds[v]] \in MayBeFrozen
           /\ ~isJoined /\ holds[v] \notin frozen =>
                KindOf(v) \in MayChange /\ sites[v] = {holds[v]}
<1>1. Covers(v) /\ Exact(v) /\ TypeOK /\ \A s \in sites[v] : kinds[s] # Unknown
  BY DEF Inv
<1>2. MayBeFrozen \subseteq IsObject
  BY DEF IsObject
<1> QED BY <1>1, <1>2, KindOfSites DEF Covers, Exact, IsObject, MayChange, MayBeFrozen

THEOREM Start == Init => Inv
  BY SiteType DEF Init, Inv, TypeOK, Covers, Exact, Straight, ToldRight, Unknown, Answer

LEMMA CreateStep ==
    ASSUME Inv, NEW v \in Var, NEW s \in Site, NEW kind \in Made, Create(v, s, kind)
    PROVE  Inv'
<1> USE DEF Create, IsFree, saved
<1>0. kind \in Kind \ {"maybefrozen"}
  BY DEF Made, Kind
<1>1. TypeOK'
  BY <1>0 DEF Inv, TypeOK
<1>2. ASSUME NEW w \in Var PROVE Covers(w)' /\ Exact(w)' /\ \A t \in sites'[w] : kinds'[t] # Unknown
  <2>1. CASE w = v
    BY <1>0, <2>1, SiteType DEF Inv, TypeOK, Covers, Exact, Kind, IsObject, MayChange, MayBeFrozen, Unknown
  <2>2. CASE w # v
    <3>1. /\ sites'[w] = sites[w] /\ holds'[w] = holds[w] /\ holds[w] # s /\ s \notin sites[w]
          /\ holds[w] \in frozen' <=> holds[w] \in frozen
          /\ holds[w] # NoObject => kinds'[holds[w]] = kinds[holds[w]]
          /\ \A t \in sites[w] : kinds'[t] = kinds[t]
      BY <2>2 DEF Inv, TypeOK
    <3> QED BY <3>1 DEF Inv, Covers, Exact
  <2> QED BY <2>1, <2>2
<1>3. ASSUME NEW w \in Var PROVE Straight(w)'
  BY SiteType DEF Inv, TypeOK, Straight
<1> QED BY <1>1, <1>2, <1>3 DEF Inv, ToldRight, saved

LEMMA AssignStep ==
    ASSUME Inv, NEW v \in Var, NEW w \in Var, NEW s \in Site, Assign(v, w, s)
    PROVE  Inv'
<1> USE DEF Assign, IsFree, IsKnown, saved
<1>0. KindOf(w) \in Kind
  BY KindOfSites DEF Inv
<1>1. TypeOK'
  BY <1>0 DEF Inv, TypeOK
<1>2. ASSUME NEW u \in Var PROVE Covers(u)' /\ Exact(u)' /\ \A t \in sites'[u] : kinds'[t] # Unknown
  <2>1. CASE u # v /\ KindOf(w) \in {"primitive", "global", "frozen"}
    <3>1. /\ sites'[u] = sites[u] /\ holds'[u] = holds[u] /\ holds[u] # s /\ s \notin sites[u]
          /\ holds[u] # NoObject => kinds'[holds[u]] = kinds[holds[u]]
          /\ \A t \in sites[u] : kinds'[t] = kinds[t]
      BY <2>1 DEF Inv, TypeOK
    <3> QED BY <3>1 DEF Inv, Covers, Exact
  <2>2. CASE u # v /\ KindOf(w) \notin {"primitive", "global", "frozen"}
    BY <2>2 DEF Inv, TypeOK, Covers, Exact
  <2>3. CASE u = v /\ KindOf(w) \notin {"primitive", "global", "frozen"}
    BY <2>3 DEF Inv, TypeOK, Covers, Exact
  <2>4. CASE u = v /\ KindOf(w) \in {"primitive", "global", "frozen"}
    <3>1. /\ sites'[v] = {s} /\ kinds'[s] = KindOf(w) /\ holds'[v] = holds[w]
          /\ holds[w] # s /\ v # w
      BY <2>4 DEF Inv, TypeOK
    <3>2. holds[w] # NoObject =>
            /\ kinds'[holds[w]] = kinds[holds[w]] /\ KindOf(w) = "frozen"
            /\ kinds[holds[w]] \in MayBeFrozen
            /\ ~isJoined => holds[w] \in frozen
      BY <2>4, <3>1, KindOfObject DEF Inv, TypeOK, IsObject, MayChange, MayBeFrozen
    <3> QED BY <1>0, <2>4, <3>1, <3>2 DEF Covers, Exact, Kind, Unknown, MayBeFrozen, IsObject
  <2> QED BY <2>1, <2>2, <2>3, <2>4
<1>3. ASSUME NEW u \in Var PROVE Straight(u)'
  BY DEF Inv, TypeOK, Straight
<1> QED BY <1>1, <1>2, <1>3 DEF Inv, ToldRight, saved

LEMMA MaybeAssignStep ==
    ASSUME Inv, NEW v \in Var, NEW w \in Var, NEW isTaken \in BOOLEAN, MaybeAssign(v, w, isTaken)
    PROVE  Inv'
<1> USE DEF MaybeAssign, IsKnown, saved
<1>1. TypeOK'
  BY DEF Inv, TypeOK
<1>2. ASSUME NEW u \in Var PROVE Covers(u)' /\ Exact(u)' /\ \A t \in sites'[u] : kinds'[t] # Unknown
  <2>1. CASE u # v
    <3>1. sites'[u] = sites[u] /\ holds'[u] = holds[u]
      BY <2>1 DEF Inv, TypeOK
    <3> QED BY <3>1 DEF Inv, Covers, Exact
  <2>2. CASE u = v
    <3>1. sites'[v] = sites[v] \cup sites[w] /\ holds'[v] \in {holds[v], holds[w]}
      BY DEF Inv, TypeOK
    <3>2. Covers(v) /\ Covers(w)
      BY DEF Inv
    <3>3. Covers(v)'
      BY <3>1, <3>2 DEF Covers
    <3> QED BY <2>2, <3>1, <3>3 DEF Inv, Exact
  <2> QED BY <2>1, <2>2
<1> QED BY <1>1, <1>2 DEF Inv, Straight, ToldRight, saved

LEMMA FreezeStep ==
    ASSUME Inv, NEW v \in Var, Freeze(v)
    PROVE  Inv'
<1> USE DEF Freeze, IsKnown, saved
<1>1. TypeOK'
  BY DEF Inv, TypeOK, Kind
<1>2. ASSUME NEW s \in Site
      PROVE  /\ kinds'[s] = kinds[s] \/ (kinds'[s] = "frozen" /\ s \in sites[v])
             /\ kinds[s] \in MayBeFrozen => kinds'[s] \in MayBeFrozen
             /\ kinds[s] \in IsObject => kinds'[s] \in IsObject
             /\ kinds[s] # Unknown => kinds'[s] # Unknown
  BY DEF Inv, TypeOK, MayBeFrozen, IsObject, Unknown
<1>3. holds[v] # NoObject => holds[v] \in Site /\ kinds'[holds[v]] \in MayBeFrozen
  <2> SUFFICES ASSUME holds[v] # NoObject PROVE holds[v] \in Site /\ kinds'[holds[v]] \in MayBeFrozen
    OBVIOUS
  <2>1. holds[v] \in Site /\ Covers(v)
    BY DEF Inv, TypeOK
  <2>2. CASE KindOf(v) = "frozen"
    BY <1>2, <2>1, <2>2, KindOfObject
  <2>3. CASE KindOf(v) # "frozen"
    <3>1. KindOf(v) \notin {"primitive", "global", "frozen"}
      BY <2>3, KindOfObject DEF IsObject, MayChange, MayBeFrozen
    <3> QED BY <1>2, <2>1, <3>1 DEF Covers, MayBeFrozen
  <2> QED BY <2>2, <2>3
<1>4. ASSUME NEW u \in Var PROVE Covers(u)' /\ Exact(u)' /\ \A t \in sites'[u] : kinds'[t] # Unknown
  <2>1. sites' = sites /\ holds' = holds /\ sites[u] \subseteq Site /\ holds[u] \in Site \cup {NoObject}
    BY DEF Inv, TypeOK
  <2>2. holds[u] # NoObject /\ holds[u] \in frozen' /\ holds[u] \notin frozen => holds[u] = holds[v]
    BY <2>1 DEF Inv, TypeOK
  <2>3. Covers(u)'
    BY <1>2, <1>3, <2>1, <2>2 DEF Inv, Covers
  <2>4. Exact(u)'
    <3> SUFFICES ASSUME ~isJoined, holds[u] # NoObject, holds[u] \notin frozen'
                 PROVE  kinds'[holds[u]] \in MayChange /\ sites[u] = {holds[u]}
      BY <2>1 DEF Exact
    <3>1. holds[u] \notin frozen /\ holds[u] # holds[v] /\ kinds[holds[u]] \in MayChange
          /\ sites[u] = {holds[u]}
      BY DEF Inv, Exact
    <3>2. holds[u] \notin sites[v] \/ kinds'[holds[u]] = kinds[holds[u]]
      BY <2>1, <3>1 DEF Inv, Straight, TypeOK
    <3> QED BY <1>2, <2>1, <3>1, <3>2
  <2> QED BY <1>2, <2>1, <2>3, <2>4 DEF Inv
<1> QED BY <1>1, <1>4 DEF Inv, Straight, ToldRight, saved

LEMMA ChangeStep ==
    ASSUME Inv, NEW v \in Var, NEW isSure \in BOOLEAN, Change(v, isSure)
    PROVE  Inv'
<1> USE DEF Change, known, saved, run
<1>1. TypeOK' /\ ToldRight'
  <2>1. KindOf(v) \in Kind
    BY KindOfSites DEF Inv
  <2>2. holds[v] # NoObject /\ holds[v] \in frozen => KindOf(v) \in MayBeFrozen
    BY KindOfObject
  <2> QED BY <2>1, <2>2 DEF Inv, TypeOK, ToldRight, Answers, Answer, Kind, MayChange, MayBeFrozen
<1> QED BY <1>1 DEF Inv, Covers, Exact, Straight

LEMMA JoinStep ==
    ASSUME Inv, Join
    PROVE  Inv'
<1> USE DEF Join, saved, run
<1>1. ASSUME NEW a \in Kind \cup {Unknown}, NEW b \in Kind \cup {Unknown}
      PROVE  /\ MergeKnown(a, b) \in Kind \cup {Unknown}
             /\ a # Unknown \/ b # Unknown => MergeKnown(a, b) # Unknown
             /\ a \in MayBeFrozen => MergeKnown(a, b) \in MayBeFrozen
             /\ a \in IsObject => MergeKnown(a, b) \in IsObject
  BY DEF MergeKnown, Merge, Kind, Unknown, MayBeFrozen, IsObject, MayChange
<1>2. ASSUME NEW s \in Site
      PROVE  /\ kinds'[s] \in Kind \cup {Unknown}
             /\ kinds[s] # Unknown \/ savedKinds[s] # Unknown => kinds'[s] # Unknown
             /\ kinds[s] \in MayBeFrozen => kinds'[s] \in MayBeFrozen
             /\ kinds[s] \in IsObject => kinds'[s] \in IsObject
  BY <1>1 DEF Inv, TypeOK
<1>3. TypeOK'
  BY <1>2 DEF Inv, TypeOK, saved, run
<1>4. ASSUME NEW v \in Var PROVE Covers(v)' /\ \A s \in sites'[v] : kinds'[s] # Unknown
  <2>1. /\ sites'[v] = sites[v] \cup savedSites[v] /\ holds'[v] = holds[v] /\ frozen' = frozen
        /\ sites[v] \subseteq Site /\ savedSites[v] \subseteq Site
        /\ holds[v] \in Site \cup {NoObject}
    BY DEF Inv, TypeOK, run
  <2> QED BY <1>2, <2>1 DEF Inv, Covers
<1> QED BY <1>3, <1>4 DEF Inv, Exact, Straight, ToldRight, saved

THEOREM Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. CASE Save
  BY <1>1 DEF Save, Inv, TypeOK, Covers, Exact, Straight, ToldRight, known, run
<1>2. CASE UNCHANGED vars
  BY <1>2 DEF vars, known, saved, run, Inv, TypeOK, Covers, Exact, Straight, ToldRight
<1> QED
  BY <1>1, <1>2, CreateStep, AssignStep, MaybeAssignStep, FreezeStep, ChangeStep, JoinStep DEF Next

THEOREM Safe ==
    Inv => TypeOK /\ ReportsEachError /\ KeepsFrozen /\ KnowsFrozen /\ SeesEachChange
<1> SUFFICES ASSUME Inv
             PROVE  TypeOK /\ ReportsEachError /\ KeepsFrozen /\ KnowsFrozen /\ SeesEachChange
  OBVIOUS
<1>1. TypeOK /\ ReportsEachError /\ KeepsFrozen
  BY DEF Inv, ToldRight, ReportsEachError, KeepsFrozen
<1>2. KnowsFrozen /\ SeesEachChange
  BY KindOfObject DEF KnowsFrozen, SeesEachChange, IsObject, MayChange, MayBeFrozen
<1> QED BY <1>1, <1>2

THEOREM Spec => [](TypeOK /\ ReportsEachError /\ KeepsFrozen /\ KnowsFrozen /\ SeesEachChange)
  BY Start, Step, Safe, PTL DEF Spec
=============================================================================
