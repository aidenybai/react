----------------------- MODULE ViewTransitionsProofs -----------------------
EXTENDS ViewTransitions, TLAPS

ASSUME Constants == Limit \in Nat /\ Limit >= 1 /\ Places \in Nat

Inv == TypeOK /\ NamesOnlyForPictures /\ NamesOfThePicture /\ HearsWhatHappened

LEMMA GoneType == Gone \in Spot
  BY DEF Spot

LEMMA WhatType == \A old, new : What(old, new) \in Happenings
  BY DEF What, Happenings

LEMMA AddKeeps ==
  ASSUME TypeOK, NEW tree \in Tree, Add(tree)
  PROVE /\ last' \in Versions /\ last' = last + 1
        /\ trees' \in [Versions -> Tree]
        /\ \A v \in 1..last : trees'[v] = trees[v]
        /\ \A v, w \in 1..last : /\ Changes(v, w)' = Changes(v, w)
                                 /\ Present(v)' = Present(v)
                                 /\ Changed(v, w)' = Changed(v, w)
<1>1. last' \in Versions /\ last' = last + 1 /\ trees' \in [Versions -> Tree]
  BY Constants DEF TypeOK, Add, Versions
<1>2. \A v \in 1..last : trees'[v] = trees[v]
  BY Constants DEF TypeOK, Add, Versions
<1>3. ASSUME NEW v \in 1..last, NEW w \in 1..last
      PROVE Changes(v, w)' = Changes(v, w) /\ Present(v)' = Present(v) /\ Changed(v, w)' = Changed(v, w)
  BY <1>2, <1>3 DEF Changes, Present, Changed
<1> QED BY <1>1, <1>2, <1>3

LEMMA Step ==
  Inv /\ [Next]_vars =>
    /\ Inv'
    /\ [shown' >= shown /\ \A v \in 1..last : trees'[v] = trees[v]]_vars
    /\ [phase = "idle" /\ phase' = "old" => shown' = shown]_vars
<1> SUFFICES ASSUME Inv, [Next]_vars
             PROVE /\ Inv'
                   /\ shown' >= shown /\ \A v \in 1..last : trees'[v] = trees[v]
                   /\ phase = "idle" /\ phase' = "old" => shown' = shown
  OBVIOUS
<1> USE Constants
<1>0. /\ last \in Nat /\ shown \in Nat /\ from \in Nat /\ target \in Nat
      /\ from \in 1..last /\ target \in 1..last /\ shown \in 1..last
  BY DEF Inv, TypeOK, Versions
<1>1. CASE Update
  <2>1. PICK tree \in Tree : Add(tree)
    BY <1>1 DEF Update
  <2>2. TypeOK'
    BY <1>0, <1>1, <2>1, AddKeeps DEF Update, Inv, TypeOK
  <2>3. NamesOnlyForPictures' /\ NamesOfThePicture'
    BY <1>0, <1>1, <2>1, AddKeeps DEF Update, Inv, NamesOnlyForPictures, NamesOfThePicture
  <2>4. HearsWhatHappened'
    BY <1>0, <1>1, <2>1, AddKeeps DEF Update, Inv, HearsWhatHappened, Silence
  <2> QED BY <1>0, <1>1, <2>1, <2>2, <2>3, <2>4, AddKeeps DEF Update, Inv
<1>2. ASSUME NEW v \in Versions, Start(v)
      PROVE /\ Inv'
            /\ shown' >= shown /\ \A w \in 1..last : trees'[w] = trees[w]
            /\ phase = "idle" /\ phase' = "old" => shown' = shown
  <2>1. TypeOK'
    BY <1>0, <1>2 DEF Start, Inv, TypeOK, Phases, Present, Silence, Happenings
  <2>2. NamesOnlyForPictures' /\ NamesOfThePicture' /\ HearsWhatHappened'
    BY <1>2 DEF Start, NamesOnlyForPictures, NamesOfThePicture, HearsWhatHappened, Present, Silence
  <2> QED BY <1>0, <1>2, <2>1, <2>2 DEF Start, Inv
<1>9. ASSUME NEW v \in Versions, ShowAtOnce(v)
      PROVE /\ Inv'
            /\ shown' >= shown /\ \A w \in 1..last : trees'[w] = trees[w]
            /\ phase = "idle" /\ phase' = "old" => shown' = shown
  <2>1. TypeOK'
    BY <1>0, <1>9 DEF ShowAtOnce, Inv, TypeOK
  <2>2. NamesOnlyForPictures' /\ NamesOfThePicture'
    BY <1>9 DEF ShowAtOnce, Inv, NamesOnlyForPictures, NamesOfThePicture
  <2>3. HearsWhatHappened'
    BY <1>9 DEF ShowAtOnce, Inv, HearsWhatHappened, Changes, Silence
  <2> QED BY <1>0, <1>9, <2>1, <2>2, <2>3 DEF ShowAtOnce, Inv
<1>3. CASE Change
  <2>1. TypeOK'
    BY <1>0, <1>3 DEF Change, Inv, TypeOK, Phases, Changed, Present
  <2>2. NamesOnlyForPictures' /\ NamesOfThePicture'
    BY <1>3 DEF Change, NamesOnlyForPictures, NamesOfThePicture, Changed, Present
  <2>3. HearsWhatHappened'
    BY <1>3 DEF Change, Inv, HearsWhatHappened, Silence
  <2>4. shown' >= shown
    BY <1>0, <1>3 DEF Change, Inv, TypeOK, NamesOfThePicture
  <2> QED BY <1>3, <2>1, <2>2, <2>3, <2>4 DEF Change, Inv
<1>4. CASE Tell
  <2>1. TypeOK'
    BY <1>4, WhatType DEF Tell, Inv, TypeOK, Phases, Changes
  <2>2. NamesOnlyForPictures' /\ NamesOfThePicture' /\ HearsWhatHappened'
    BY <1>4 DEF Tell, NamesOnlyForPictures, NamesOfThePicture, HearsWhatHappened, Changes
  <2> QED BY <1>0, <1>4, <2>1, <2>2 DEF Tell, Inv
<1>8. CASE Forget
  <2>1. TypeOK'
    BY <1>8 DEF Forget, Inv, TypeOK
  <2>2. NamesOnlyForPictures' /\ NamesOfThePicture'
    BY <1>8 DEF Forget, NamesOnlyForPictures, NamesOfThePicture
  <2>3. HearsWhatHappened'
    BY <1>8 DEF Forget, Inv, HearsWhatHappened, Changes, Silence
  <2> QED BY <1>0, <1>8, <2>1, <2>2, <2>3 DEF Forget, Inv
<1>5. CASE Finish
  <2>1. TypeOK'
    BY <1>5 DEF Finish, Inv, TypeOK, Phases
  <2>2. NamesOnlyForPictures' /\ NamesOfThePicture'
    BY <1>5 DEF Finish, NamesOnlyForPictures, NamesOfThePicture
  <2>3. HearsWhatHappened'
    BY <1>5 DEF Finish, Inv, HearsWhatHappened, Changes, Silence
  <2> QED BY <1>0, <1>5, <2>1, <2>2, <2>3 DEF Finish, Inv
<1>6. CASE Interrupt
  <2>1. PICK tree \in Tree : Add(tree)
    BY <1>6 DEF Interrupt
  <2>2. Changes(from, target)' = Changes(from, target)
    BY <1>0, <1>6, <2>1, AddKeeps DEF Interrupt, Inv
  <2>3. TypeOK'
    BY <1>0, <1>6, <2>1, AddKeeps, WhatType DEF Interrupt, Inv, TypeOK, Phases, Changes
  <2>4. NamesOnlyForPictures' /\ NamesOfThePicture'
    BY <1>6 DEF Interrupt, NamesOnlyForPictures, NamesOfThePicture
  <2>5. HearsWhatHappened'
    BY <1>6, <2>2 DEF Interrupt, HearsWhatHappened
  <2> QED BY <1>0, <1>6, <2>1, <2>3, <2>4, <2>5, AddKeeps DEF Interrupt, Inv
<1>7. CASE UNCHANGED vars
  BY <1>0, <1>7 DEF vars, Inv, TypeOK, NamesOnlyForPictures, NamesOfThePicture, HearsWhatHappened,
      Changes, Changed, Present, Silence
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5, <1>6, <1>7, <1>8, <1>9 DEF Next

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY Constants, GoneType DEF Init, Inv, TypeOK, NamesOnlyForPictures, NamesOfThePicture,
      HearsWhatHappened, Versions, Tree, Blank, Phases, Silence, Happenings
<1> QED BY <1>1, Step, PTL DEF Spec

THEOREM Forward == Spec => GoesForward /\ KeepsTheOldTree
  BY Safety, Step, PTL DEF Spec, GoesForward, KeepsTheOldTree
=============================================================================
