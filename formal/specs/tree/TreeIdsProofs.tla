---------------------------- MODULE TreeIdsProofs ----------------------------
EXTENDS TreeIds, TLAPS

ASSUME WidthType == Width \subseteq Nat

(* The id is `rest` below the place value `split`, whatever steps follow. *)
Ends(id, place, rest) ==
    /\ rest \in 0..(split - 1)
    /\ \E high \in Nat, scale \in Nat : id = high * split + rest /\ place = scale * split

Inv ==
    /\ TypeOK
    /\ phase = "same" => first = second /\ unit = other /\ first < unit
    /\ phase = "apart" =>
         \E rest, otherRest \in Nat :
             rest # otherRest /\ Ends(first, unit, rest) /\ Ends(second, other, otherRest)
    /\ phase = "below" => first < second

LEMMA Positive ==
    ASSUME NEW width \in Nat, NEW slot \in 1..(width - 1), NEW place \in Nat \ {0}
    PROVE  /\ width >= 2 /\ slot \in Nat
           /\ slot * place \in Nat /\ place <= slot * place
           /\ place * width \in Nat \ {0}
           /\ slot * place + place <= place * width
<1>1. width >= 2 /\ slot \in Nat /\ slot >= 1 /\ slot + 1 <= width
  OBVIOUS
<1>2. slot * place \in Nat /\ place * width \in Nat
  BY <1>1
<1>3. slot * place = place + (slot - 1) * place /\ (slot - 1) * place >= 0
  BY <1>1
<1>4. place * width = slot * place + place + (width - slot - 1) * place
      /\ (width - slot - 1) * place >= 0
  BY <1>1
<1> QED BY <1>1, <1>2, <1>3, <1>4

LEMMA Unique ==
    ASSUME NEW size \in Nat, NEW high \in Nat, NEW otherHigh \in Nat,
           NEW rest \in 0..(size - 1), NEW otherRest \in 0..(size - 1),
           high * size + rest = otherHigh * size + otherRest
    PROVE  rest = otherRest
<1>1. ASSUME NEW low \in Nat, NEW more \in Nat, low < more
      PROVE  low * size + size <= more * size
  <2>1. more * size = low * size + size + (more - low - 1) * size
        /\ (more - low - 1) * size >= 0
    BY <1>1
  <2> QED BY <2>1
<1>2. CASE high = otherHigh
  BY <1>2
<1>3. CASE high < otherHigh
  <2>1. high * size + size <= otherHigh * size /\ high * size \in Nat /\ otherHigh * size \in Nat
    BY <1>1, <1>3
  <2> QED BY <2>1
<1>4. CASE otherHigh < high
  <2>1. otherHigh * size + size <= high * size /\ high * size \in Nat /\ otherHigh * size \in Nat
    BY <1>1, <1>4
  <2> QED BY <2>1
<1> QED BY <1>2, <1>3, <1>4

LEMMA KeepsItsEnd ==
    ASSUME split \in Nat, NEW id \in Nat, NEW place \in Nat, NEW rest \in Nat,
           Ends(id, place, rest), NEW width \in Nat, NEW slot \in Nat
    PROVE  Ends(id + slot * place, place * width, rest)
<1>1. PICK high \in Nat, scale \in Nat : id = high * split + rest /\ place = scale * split
  BY DEF Ends
<1>2. high + slot * scale \in Nat /\ scale * width \in Nat
  OBVIOUS
<1>3. id + slot * place = (high + slot * scale) * split + rest
  BY <1>1
<1>4. place * width = (scale * width) * split
  BY <1>1
<1> QED BY <1>2, <1>3, <1>4 DEF Ends

LEMMA Step ==
    ASSUME Inv, NEW width \in Width, NEW slot \in 1..(width - 1),
           \/ Together(width, slot)
           \/ \E otherSlot \in 1..(width - 1) : Part(width, slot, otherSlot)
           \/ Reach(width, slot)
           \/ StepFirst(width, slot)
           \/ StepSecond(width, slot)
    PROVE  Inv'
<1>0. width \in Nat /\ slot \in Nat
  BY WidthType
<1>1. CASE Together(width, slot)
  <2>1. unit \in Nat \ {0} /\ first \in Nat /\ first < unit /\ second = first /\ other = unit
    BY <1>1 DEF Inv, TypeOK, Together
  <2>2. slot * unit \in Nat /\ unit * width \in Nat \ {0} /\ slot * unit + unit <= unit * width
    BY <1>0, <2>1, Positive
  <2> QED BY <1>1, <2>1, <2>2 DEF Inv, TypeOK, Together
<1>2. ASSUME NEW otherSlot \in 1..(width - 1), Part(width, slot, otherSlot) PROVE Inv'
  <2>1. unit \in Nat \ {0} /\ first \in Nat /\ first < unit
    BY <1>2 DEF Inv, TypeOK, Part
  <2>2. /\ slot * unit \in Nat /\ otherSlot * unit \in Nat /\ unit * width \in Nat \ {0}
        /\ slot * unit + unit <= unit * width /\ otherSlot * unit + unit <= unit * width
    BY <1>0, <2>1, Positive
  <2>3. slot * unit # otherSlot * unit
    <3>1. slot \in Int /\ otherSlot \in Int /\ slot # otherSlot
      BY <1>0, <1>2 DEF Part
    <3>2. (slot - otherSlot) * unit # 0
      BY <2>1, <3>1
    <3> QED BY <2>1, <3>1, <3>2
  <2>4. Ends(first, unit, first)' /\ Ends(second, other, second)'
    <3>1. /\ first' \in 0..(split' - 1) /\ second' \in 0..(split' - 1)
          /\ unit' = split' /\ other' = split' /\ split' \in Nat
      BY <1>2, <2>1, <2>2 DEF Part
    <3>2. first' = 0 * split' + first' /\ second' = 0 * split' + second' /\ split' = 1 * split'
      BY <3>1
    <3> QED BY <3>1, <3>2 DEF Ends
  <2>5. first' # second' /\ first' \in Nat /\ second' \in Nat
    BY <1>2, <2>1, <2>2, <2>3 DEF Part
  <2> QED BY <1>2, <2>1, <2>2, <2>4, <2>5 DEF Inv, TypeOK, Part
<1>3. CASE Reach(width, slot)
  <2>1. other \in Nat \ {0} /\ first \in Nat /\ second = first
    BY <1>3 DEF Inv, TypeOK, Reach
  <2>2. slot * other \in Nat /\ other * width \in Nat \ {0} /\ other <= slot * other
    BY <1>0, <2>1, Positive
  <2> QED BY <1>3, <2>1, <2>2 DEF Inv, TypeOK, Reach
<1>4. CASE StepFirst(width, slot)
  <2>1. unit \in Nat \ {0} /\ first \in Nat /\ split \in Nat
    BY DEF Inv, TypeOK
  <2>2. slot * unit \in Nat /\ unit * width \in Nat \ {0}
    BY <1>0, <2>1, Positive
  <2>3. PICK rest \in Nat, otherRest \in Nat :
          rest # otherRest /\ Ends(first, unit, rest) /\ Ends(second, other, otherRest)
    BY <1>4 DEF Inv, StepFirst
  <2>4. Ends(first + slot * unit, unit * width, rest)
    BY <1>0, <2>1, <2>3, KeepsItsEnd
  <2>5. Ends(first, unit, rest)' /\ Ends(second, other, otherRest)'
    BY <1>4, <2>3, <2>4 DEF Ends, StepFirst
  <2> QED BY <1>4, <2>1, <2>2, <2>3, <2>5 DEF Inv, TypeOK, StepFirst
<1>5. CASE StepSecond(width, slot)
  <2>1. other \in Nat \ {0} /\ second \in Nat /\ split \in Nat
    BY DEF Inv, TypeOK
  <2>2. slot * other \in Nat /\ other * width \in Nat \ {0}
    BY <1>0, <2>1, Positive
  <2>3. CASE phase = "below"
    BY <1>5, <2>1, <2>2, <2>3 DEF Inv, TypeOK, StepSecond
  <2>4. CASE phase = "apart"
    <3>1. PICK rest \in Nat, otherRest \in Nat :
            rest # otherRest /\ Ends(first, unit, rest) /\ Ends(second, other, otherRest)
      BY <2>4 DEF Inv
    <3>2. Ends(second + slot * other, other * width, otherRest)
      BY <1>0, <2>1, <3>1, KeepsItsEnd
    <3>3. Ends(first, unit, rest)' /\ Ends(second, other, otherRest)'
      BY <1>5, <3>1, <3>2 DEF Ends, StepSecond
    <3> QED BY <1>5, <2>1, <2>2, <2>4, <3>1, <3>3 DEF Inv, TypeOK, StepSecond
  <2> QED BY <1>5, <2>3, <2>4 DEF StepSecond
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5

THEOREM Safety == Spec => []NeverEqual
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK
<1>2. Inv /\ UNCHANGED vars => Inv'
  BY DEF vars, Inv, TypeOK, Ends
<1>3. Inv /\ [Next]_vars => Inv'
  BY <1>2, Step DEF Next
<1>4. Inv => NeverEqual
  <2> SUFFICES ASSUME Inv, phase = "apart" PROVE first # second
    BY DEF Inv, TypeOK, NeverEqual
  <2>1. PICK rest \in Nat, otherRest \in Nat :
          rest # otherRest /\ Ends(first, unit, rest) /\ Ends(second, other, otherRest)
    BY DEF Inv
  <2> QED BY <2>1, Unique DEF Ends, Inv, TypeOK
<1> QED BY <1>1, <1>3, <1>4, PTL DEF Spec
=============================================================================
