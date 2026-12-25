--------------------------- MODULE AliasingProofs ---------------------------
EXTENDS Aliasing, TLAPS

(* Every object has a variable that it was made for, which isn't a phi. *)
Origins ==
    /\ \A v \in has : holds[v] \in made
    /\ \A o \in made : origin[o] \notin Phi
    /\ \A o \in Obj : parts[o] \subseteq made /\ (parts[o] # {} => o \in made)

Sees(S, v, isBack, deep) == <<v, isBack, deep>> \in S

(* What each closed set has. A search that is over is one of them. *)
ToOrigin(S) ==
    \A v \in has, t \in BOOLEAN :
        Sees(S, v, TRUE, t) => Sees(S, origin[holds[v]], TRUE, t)
FromOrigin(S) ==
    \A v \in has, t \in BOOLEAN :
        Sees(S, origin[holds[v]], TRUE, t) => Sees(S, v, FALSE, t)
ToPart(S) ==
    \A o \in Obj : \A p \in parts[o] :
        Sees(S, origin[o], TRUE, TRUE) => Sees(S, origin[p], TRUE, TRUE)
FromPart(S) ==
    \A o \in Obj : \A p \in parts[o] : \A t \in BOOLEAN :
        Sees(S, origin[p], TRUE, t) => Sees(S, origin[o], TRUE, t)
Links(S) == ToOrigin(S) /\ FromOrigin(S) /\ ToPart(S) /\ FromPart(S)

Linked == \A S \in SUBSET All : IsClosed(S) => Links(S)

Inv ==
    /\ TypeOK /\ Origins /\ Linked
    /\ isSearching => start \in has /\ <<start, TRUE, isDeep>> \in seen

(* The rules of the search, one by one. *)
LEMMA Rules ==
    ASSUME NEW S \in SUBSET All, IsClosed(S), NEW v \in Var, NEW w \in Var,
           NEW b \in BOOLEAN, NEW t \in BOOLEAN, Sees(S, v, b, t)
    PROVE  /\ <<v, w>> \in alias \cup capture \cup part => Sees(S, w, FALSE, t)
           /\ <<w, v>> \in alias /\ b => Sees(S, w, TRUE, t)
           /\ <<w, v>> \in part => Sees(S, w, TRUE, TRUE)
           /\ <<w, v>> \in capture /\ t => Sees(S, w, TRUE, TRUE)
           /\ v \notin Phi => Sees(S, v, TRUE, t)
           /\ Sees(S, v, FALSE, t)
           /\ Sees(S, v, b, FALSE)
<1>0. <<v, b, t>> \in S
  BY DEF Sees
<1>1. \A f \in All : Follows(<<v, b, t>>, f) => f \in S
  BY <1>0 DEF IsClosed
<1>2. /\ <<w, FALSE, t>> \in All /\ <<w, TRUE, t>> \in All /\ <<w, TRUE, TRUE>> \in All
      /\ <<v, TRUE, t>> \in All /\ <<v, FALSE, t>> \in All /\ <<v, b, FALSE>> \in All
  BY DEF All
<1>3. <<v, w>> \in alias \cup capture \cup part => Follows(<<v, b, t>>, <<w, FALSE, t>>)
  BY DEF Follows
<1>4. <<w, v>> \in alias /\ b => Follows(<<v, b, t>>, <<w, TRUE, t>>)
  BY DEF Follows
<1>5. <<w, v>> \in part => Follows(<<v, b, t>>, <<w, TRUE, TRUE>>)
  BY DEF Follows
<1>6. <<w, v>> \in capture /\ t => Follows(<<v, b, t>>, <<w, TRUE, TRUE>>)
  BY DEF Follows
<1>7. v \notin Phi => Follows(<<v, b, t>>, <<v, TRUE, t>>)
  BY DEF Follows
<1>8. Follows(<<v, b, t>>, <<v, FALSE, t>>) /\ Follows(<<v, b, t>>, <<v, b, FALSE>>)
  BY DEF Follows
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5, <1>6, <1>7, <1>8 DEF Sees

(* More edges only ask for more. *)
LEMMA Grows ==
    ASSUME NEW S \in SUBSET All, IsClosed(S)',
           alias \subseteq alias', capture \subseteq capture', part \subseteq part'
    PROVE  IsClosed(S)
<1>1. ASSUME NEW e \in S, NEW f \in All, Follows(e, f) PROVE Follows(e, f)'
  BY <1>1 DEF Follows
<1> QED BY <1>1 DEF IsClosed

THEOREM Start == Init => Inv
  BY PhiType DEF Init, Inv, TypeOK, Origins, Linked, Links, ToOrigin, FromOrigin, ToPart, FromPart, All

LEMMA CreateStep ==
    ASSUME Inv, NEW v \in Var, NEW o \in Obj, Create(v, o), UNCHANGED search PROVE Inv'
<1> USE DEF Create, Hold, Make
<1>1. TypeOK'
  BY DEF Inv, TypeOK, search, All
<1>2. Origins'
  BY DEF Inv, TypeOK, Origins
<1>3. ASSUME NEW S \in SUBSET All, IsClosed(S)' PROVE Links(S)'
  <2>1. IsClosed(S) /\ Links(S)
    BY <1>3, Grows DEF Inv, Linked
  <2>2. ToOrigin(S)' /\ FromOrigin(S)'
    <3> SUFFICES ASSUME NEW w \in has', NEW t \in BOOLEAN
        PROVE /\ Sees(S, w, TRUE, t) => Sees(S, origin'[holds'[w]], TRUE, t)
              /\ Sees(S, origin'[holds'[w]], TRUE, t) => Sees(S, w, FALSE, t)
      BY DEF ToOrigin, FromOrigin, Sees
    <3>1. CASE w = v
      BY <3>1, <2>1, Rules DEF Inv, TypeOK
    <3>2. CASE w # v
      BY <3>2, <2>1 DEF Inv, TypeOK, Origins, Links, ToOrigin, FromOrigin
    <3> QED BY <3>1, <3>2
  <2>3. ToPart(S)' /\ FromPart(S)'
    BY <2>1 DEF Inv, TypeOK, Origins, Links, ToPart, FromPart, Sees
  <2> QED BY <2>2, <2>3 DEF Links
<1> QED BY <1>1, <1>2, <1>3 DEF Inv, Linked, search, All

LEMMA AssignStep ==
    ASSUME Inv, NEW x \in Var, NEW v \in Var, Assign(x, v), UNCHANGED search PROVE Inv'
<1> USE DEF Assign, Hold
<1>1. TypeOK'
  BY DEF Inv, TypeOK, search, All
<1>2. Origins'
  BY DEF Inv, TypeOK, Origins
<1>3. ASSUME NEW S \in SUBSET All, IsClosed(S)' PROVE Links(S)'
  <2>1. IsClosed(S) /\ Links(S)
    BY <1>3, Grows DEF Inv, Linked
  <2>2. ToOrigin(S)' /\ FromOrigin(S)'
    <3> SUFFICES ASSUME NEW w \in has', NEW t \in BOOLEAN
        PROVE /\ Sees(S, w, TRUE, t) => Sees(S, origin[holds'[w]], TRUE, t)
              /\ Sees(S, origin[holds'[w]], TRUE, t) => Sees(S, w, FALSE, t)
      BY DEF ToOrigin, FromOrigin, Sees
    <3>1. CASE w = v
      <4>1. holds'[w] = holds[x] /\ <<x, v>> \in alias'
        BY <3>1 DEF Inv, TypeOK
      <4>2. Sees(S, v, TRUE, t) => Sees(S, x, TRUE, t)
        BY <4>1, <1>3, <1>1, PhiType DEF IsClosed, Follows, Sees, All, TypeOK
      <4>3. Sees(S, x, FALSE, t) => Sees(S, v, FALSE, t)
        BY <4>1, <1>3, <1>1, PhiType DEF IsClosed, Follows, Sees, All, TypeOK
      <4> QED BY <3>1, <4>1, <4>2, <4>3, <2>1 DEF Links, ToOrigin, FromOrigin
    <3>2. CASE w # v
      BY <3>2, <2>1 DEF Inv, TypeOK, Links, ToOrigin, FromOrigin
    <3> QED BY <3>1, <3>2
  <2>3. ToPart(S)' /\ FromPart(S)'
    BY <2>1 DEF Links, ToPart, FromPart, Sees
  <2> QED BY <2>2, <2>3 DEF Links
<1> QED BY <1>1, <1>2, <1>3 DEF Inv, Linked, search, All

LEMMA MeetStep ==
    ASSUME Inv, NEW xs \in SUBSET Var, NEW x \in xs, NEW v \in Var, Meet(xs, x, v), UNCHANGED search
    PROVE  Inv'
<1> USE DEF Meet, Hold
<1>0. <<x, v>> \in alias' /\ alias \subseteq alias' /\ x \in Var /\ x \in has
  OBVIOUS
<1>1. TypeOK'
  BY DEF Inv, TypeOK, search, All
<1>2. Origins'
  BY DEF Inv, TypeOK, Origins
<1>3. ASSUME NEW S \in SUBSET All, IsClosed(S)' PROVE Links(S)'
  <2>1. IsClosed(S) /\ Links(S)
    BY <1>3, <1>0, Grows DEF Inv, Linked
  <2>2. ToOrigin(S)' /\ FromOrigin(S)'
    <3> SUFFICES ASSUME NEW w \in has', NEW t \in BOOLEAN
        PROVE /\ Sees(S, w, TRUE, t) => Sees(S, origin[holds'[w]], TRUE, t)
              /\ Sees(S, origin[holds'[w]], TRUE, t) => Sees(S, w, FALSE, t)
      BY DEF ToOrigin, FromOrigin, Sees
    <3>1. CASE w = v
      <4>1. holds'[w] = holds[x]
        BY <3>1 DEF Inv, TypeOK
      <4>2. Sees(S, v, TRUE, t) => Sees(S, x, TRUE, t)
        BY <1>0, <1>3, <1>1, PhiType DEF IsClosed, Follows, Sees, All, TypeOK
      <4>3. Sees(S, x, FALSE, t) => Sees(S, v, FALSE, t)
        BY <1>0, <1>3, <1>1, PhiType DEF IsClosed, Follows, Sees, All, TypeOK
      <4> QED BY <3>1, <4>1, <4>2, <4>3, <1>0, <2>1 DEF Links, ToOrigin, FromOrigin
    <3>2. CASE w # v
      BY <3>2, <2>1 DEF Inv, TypeOK, Links, ToOrigin, FromOrigin
    <3> QED BY <3>1, <3>2
  <2>3. ToPart(S)' /\ FromPart(S)'
    BY <2>1 DEF Links, ToPart, FromPart, Sees
  <2> QED BY <2>2, <2>3 DEF Links
<1> QED BY <1>1, <1>2, <1>3 DEF Inv, Linked, search, All

LEMMA CaptureStep ==
    ASSUME Inv, NEW x \in Var, NEW y \in Var, Capture(x, y), UNCHANGED search PROVE Inv'
<1> USE DEF Capture
<1>1. TypeOK'
  BY DEF Inv, TypeOK, search, All
<1>2. Origins'
  BY DEF Inv, TypeOK, Origins
<1>3. ASSUME NEW S \in SUBSET All, IsClosed(S)' PROVE Links(S)'
  <2>1. IsClosed(S) /\ Links(S)
    BY <1>3, Grows DEF Inv, Linked
  <2>2. ToOrigin(S)' /\ FromOrigin(S)'
    BY <2>1 DEF Links, ToOrigin, FromOrigin, Sees
  <2>3. ASSUME NEW t \in BOOLEAN
        PROVE /\ Sees(S, origin[holds[y]], TRUE, TRUE) => Sees(S, origin[holds[x]], TRUE, TRUE)
              /\ Sees(S, origin[holds[x]], TRUE, t) => Sees(S, origin[holds[y]], TRUE, t)
    <3>1. <<x, y>> \in capture'
      OBVIOUS
    <3>2. Sees(S, y, FALSE, TRUE) => Sees(S, x, TRUE, TRUE)
      BY <3>1, <1>3 DEF IsClosed, Follows, Sees, All
    <3>3. Sees(S, x, FALSE, t) => Sees(S, y, FALSE, t)
      BY <3>1, <1>3 DEF IsClosed, Follows, Sees, All
    <3>4. Sees(S, y, FALSE, t) => Sees(S, y, TRUE, t)
      BY <2>1, Rules
    <3> QED BY <3>2, <3>3, <3>4, <2>1 DEF Links, ToOrigin, FromOrigin
  <2>4. ToPart(S)' /\ FromPart(S)'
    <3> SUFFICES ASSUME NEW o \in Obj, NEW p \in parts'[o], NEW t \in BOOLEAN
        PROVE /\ Sees(S, origin[o], TRUE, TRUE) => Sees(S, origin[p], TRUE, TRUE)
              /\ Sees(S, origin[p], TRUE, t) => Sees(S, origin[o], TRUE, t)
      BY DEF ToPart, FromPart, Sees
    <3>1. CASE p \in parts[o]
      BY <3>1, <2>1 DEF Links, ToPart, FromPart
    <3>2. CASE o = holds[y] /\ p = holds[x]
      BY <3>2, <2>3
    <3> QED BY <3>1, <3>2 DEF Inv, TypeOK
  <2> QED BY <2>2, <2>4 DEF Links
<1> QED BY <1>1, <1>2, <1>3 DEF Inv, Linked, search, All

LEMMA ReadStep ==
    ASSUME Inv, NEW x \in Var, NEW v \in Var, NEW o \in Obj, Read(x, v, o), UNCHANGED search
    PROVE  Inv'
<1> USE DEF Read, Hold
<1>1. TypeOK'
  BY DEF Inv, TypeOK, search, All
<1>2. Origins'
  BY DEF Inv, TypeOK, Origins
<1>3. ASSUME NEW S \in SUBSET All, IsClosed(S)' PROVE Links(S)'
  <2>1. IsClosed(S) /\ Links(S)
    BY <1>3, Grows DEF Inv, Linked
  <2>2. ToOrigin(S)' /\ FromOrigin(S)'
    <3> SUFFICES ASSUME NEW w \in has', NEW t \in BOOLEAN
        PROVE /\ Sees(S, w, TRUE, t) => Sees(S, origin[holds'[w]], TRUE, t)
              /\ Sees(S, origin[holds'[w]], TRUE, t) => Sees(S, w, FALSE, t)
      BY DEF ToOrigin, FromOrigin, Sees
    <3>1. CASE w = v
      <4>0. holds'[w] = o /\ <<x, v>> \in part' /\ holds[x] \in Obj /\ origin[o] \in Var
        BY <3>1 DEF Inv, TypeOK
      <4>1. Sees(S, v, TRUE, t) => Sees(S, x, TRUE, TRUE)
        BY <4>0, <1>3 DEF IsClosed, Follows, Sees, All
      <4>2. Sees(S, x, TRUE, TRUE) => Sees(S, origin[o], TRUE, TRUE)
        BY <2>1, <4>0 DEF Links, ToOrigin, ToPart
      <4>3. Sees(S, origin[o], TRUE, TRUE) => Sees(S, origin[o], TRUE, t)
        BY <2>1, <4>0, Rules
      <4>4. Sees(S, origin[o], TRUE, t) => Sees(S, x, FALSE, t)
        BY <2>1, <4>0 DEF Links, FromPart, FromOrigin
      <4>5. Sees(S, x, FALSE, t) => Sees(S, v, FALSE, t)
        BY <4>0, <1>3 DEF IsClosed, Follows, Sees, All
      <4> QED BY <3>1, <4>0, <4>1, <4>2, <4>3, <4>4, <4>5
    <3>2. CASE w # v
      BY <3>2, <2>1 DEF Inv, TypeOK, Links, ToOrigin, FromOrigin
    <3> QED BY <3>1, <3>2
  <2>3. ToPart(S)' /\ FromPart(S)'
    BY <2>1 DEF Links, ToPart, FromPart, Sees
  <2> QED BY <2>2, <2>3 DEF Links
<1> QED BY <1>1, <1>2, <1>3 DEF Inv, Linked, search, All

LEMMA ReadOwnStep ==
    ASSUME Inv, NEW x \in Var, NEW v \in Var, NEW o \in Obj, ReadOwn(x, v, o), UNCHANGED search
    PROVE  Inv'
<1> USE DEF ReadOwn, Hold, Make
<1>1. TypeOK'
  BY DEF Inv, TypeOK, search, All
<1>2. Origins'
  BY DEF Inv, TypeOK, Origins
<1>3. ASSUME NEW S \in SUBSET All, IsClosed(S)' PROVE Links(S)'
  <2>1. IsClosed(S) /\ Links(S)
    BY <1>3, Grows DEF Inv, Linked
  <2>0. holds[x] \in made /\ holds[x] # o /\ origin'[o] = v /\ origin'[holds[x]] = origin[holds[x]]
    BY DEF Inv, TypeOK, Origins
  <2>2. ToOrigin(S)' /\ FromOrigin(S)'
    <3> SUFFICES ASSUME NEW w \in has', NEW t \in BOOLEAN
        PROVE /\ Sees(S, w, TRUE, t) => Sees(S, origin'[holds'[w]], TRUE, t)
              /\ Sees(S, origin'[holds'[w]], TRUE, t) => Sees(S, w, FALSE, t)
      BY DEF ToOrigin, FromOrigin, Sees
    <3>1. CASE w = v
      BY <3>1, <2>1, Rules DEF Inv, TypeOK
    <3>2. CASE w # v
      BY <3>2, <2>1 DEF Inv, TypeOK, Origins, Links, ToOrigin, FromOrigin
    <3> QED BY <3>1, <3>2
  <2>3. ASSUME NEW t \in BOOLEAN
        PROVE /\ Sees(S, origin[holds[x]], TRUE, TRUE) => Sees(S, v, TRUE, TRUE)
              /\ Sees(S, v, TRUE, t) => Sees(S, origin[holds[x]], TRUE, t)
    <3>1. <<x, v>> \in part' /\ origin[holds[x]] \in Var
      BY DEF Inv, TypeOK
    <3>2. Sees(S, x, FALSE, TRUE) => Sees(S, v, FALSE, TRUE)
      BY <3>1, <1>3 DEF IsClosed, Follows, Sees, All
    <3>3. Sees(S, v, FALSE, TRUE) => Sees(S, v, TRUE, TRUE)
      BY <2>1, Rules
    <3>4. Sees(S, v, TRUE, t) => Sees(S, x, TRUE, TRUE)
      BY <3>1, <1>3 DEF IsClosed, Follows, Sees, All
    <3>5. Sees(S, origin[holds[x]], TRUE, TRUE) => Sees(S, origin[holds[x]], TRUE, t)
      BY <3>1, <2>1, Rules
    <3> QED BY <3>2, <3>3, <3>4, <3>5, <2>1 DEF Links, ToOrigin, FromOrigin
  <2>4. ToPart(S)' /\ FromPart(S)'
    <3> SUFFICES ASSUME NEW q \in Obj, NEW p \in parts'[q], NEW t \in BOOLEAN
        PROVE /\ Sees(S, origin'[q], TRUE, TRUE) => Sees(S, origin'[p], TRUE, TRUE)
              /\ Sees(S, origin'[p], TRUE, t) => Sees(S, origin'[q], TRUE, t)
      BY DEF ToPart, FromPart, Sees
    <3>1. CASE p \in parts[q]
      BY <3>1, <2>1 DEF Inv, TypeOK, Origins, Links, ToPart, FromPart
    <3>2. CASE q = holds[x] /\ p = o
      BY <3>2, <2>0, <2>3
    <3> QED BY <3>1, <3>2 DEF Inv, TypeOK
  <2> QED BY <2>2, <2>4 DEF Links
<1> QED BY <1>1, <1>2, <1>3 DEF Inv, Linked, search, All

LEMMA SearchStep == ASSUME Inv, Mutate \/ Visit \/ End PROVE Inv'
<1>1. UNCHANGED heap
  BY DEF Mutate, Visit, End
<1>2. Origins' /\ Linked'
  BY <1>1 DEF Inv, heap, Origins, Linked, Links, ToOrigin, FromOrigin, ToPart, FromPart, Sees,
              IsClosed, Follows
<1>3. TypeOK' /\ (isSearching => start \in has /\ <<start, TRUE, isDeep>> \in seen)'
  <2>1. CASE Mutate
    BY <2>1 DEF Mutate, Inv, TypeOK, heap, All
  <2>2. CASE Visit
    BY <2>2 DEF Visit, Inv, TypeOK, heap, All
  <2>3. CASE End
    BY <2>3 DEF End, Inv, TypeOK, heap, All
  <2> QED BY <2>1, <2>2, <2>3
<1> QED BY <1>2, <1>3 DEF Inv

THEOREM Invariant == Spec => []Inv
<1>1. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE Run
    BY <2>1, CreateStep, AssignStep, MeetStep, CaptureStep, ReadStep, ReadOwnStep DEF Run
  <2>2. CASE Mutate \/ Visit \/ End
    BY <2>2, SearchStep
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars, heap, search, Inv, TypeOK, Origins, Linked, Links, ToOrigin, FromOrigin, ToPart,
                FromPart, Sees, IsClosed, Follows
  <2> QED BY <2>1, <2>2, <2>3 DEF Next
<1> QED BY <1>1, Start, PTL DEF Spec

LEMMA Covers == Inv => SeesTheChange
<1> SUFFICES ASSUME Inv, isSearching, IsClosed(seen), NEW v \in has, holds[v] \in Changed
             PROVE  \E e \in seen : e[1] = v
  BY DEF SeesTheChange
<1>1. seen \in SUBSET All /\ Links(seen) /\ start \in has /\ Sees(seen, start, TRUE, isDeep)
  BY DEF Inv, Linked, TypeOK, Sees
<1>2. isDeep \in BOOLEAN /\ v \in Var /\ holds[start] \in Obj /\ holds[v] \in Obj
  BY <1>1 DEF Inv, TypeOK
<1>3. Sees(seen, origin[holds[start]], TRUE, isDeep)
  BY <1>1, <1>2 DEF Links, ToOrigin
<1>4. \E t \in BOOLEAN : Sees(seen, origin[holds[v]], TRUE, t)
  <2>1. CASE ~isDeep
    <3>1. holds[v] = holds[start]
      BY <2>1 DEF Changed
    <3> QED BY <3>1, <1>2, <1>3
  <2>2. CASE isDeep
    <3> DEFINE R == {o \in Obj : Sees(seen, origin[o], TRUE, TRUE)}
    <3>1. holds[start] \in R
      BY <2>2, <1>2, <1>3
    <3>2. IsWhole(R)
      BY <1>1 DEF IsWhole, Links, ToPart, Inv, TypeOK
    <3>3. holds[v] \in R
      BY <2>2, <3>1, <3>2 DEF Changed, Inside
    <3> QED BY <3>3
  <2> QED BY <2>1, <2>2, <1>2
<1>5. \E t \in BOOLEAN : <<v, FALSE, t>> \in seen
  BY <1>1, <1>4 DEF Links, FromOrigin, Sees
<1> QED BY <1>5

THEOREM Safety == Spec => [](TypeOK /\ SeesTheChange)
<1>1. Inv => TypeOK
  BY DEF Inv
<1> QED BY <1>1, Covers, Invariant, PTL
=============================================================================
