--------------------------- MODULE DispatchProofs ----------------------------
EXTENDS Dispatch, TLAPS

ASSUME ConstantTypes == Depth \in Nat \ {0} /\ Events \in Nat

Shape ==
    \E end \in 0..(2 * Depth) :
        /\ calls = UpTo(end)
        /\ count > 0 /\ stop = 0 => end = End(bubbles)
        /\ stop # 0 => (end <= stop \/ (stop = Depth /\ end = Depth + 1))

Inv == TypeOK /\ Shape

LEMMA Prefix ==
    ASSUME NEW end \in 0..(2 * Depth)
    PROVE /\ UpTo(end) \in Seq(Handlers)
          /\ Len(UpTo(end)) = end
          /\ DOMAIN UpTo(end) = 1..end
          /\ \A i \in 1..end : UpTo(end)[i] = i
  BY ConstantTypes DEF UpTo, Handlers

LEMMA Ends == \A isBubbling \in BOOLEAN : End(isBubbling) \in 1..(2 * Depth)
  BY ConstantTypes DEF End

Safe == TypeOK /\ CalledOnce /\ InOrder /\ NoGaps /\ Stops /\ Completes

THEOREM Safety == Spec => []Safe
<1>1. Init => Inv
  <2> SUFFICES ASSUME Init PROVE Inv
    OBVIOUS
  <2>1. calls = UpTo(0)
    BY DEF Init, UpTo
  <2> QED BY <2>1, Prefix, ConstantTypes DEF Init, Inv, TypeOK, Shape
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. ASSUME NEW handler \in Handlers \cup {0}, NEW isBubbling \in BOOLEAN,
               Fire(handler, isBubbling)
        PROVE Inv'
    <3> DEFINE end == IF handler \in 1..End(isBubbling) THEN handler ELSE End(isBubbling)
    <3>1. End(isBubbling) \in 1..(2 * Depth) /\ end \in 0..(2 * Depth)
      BY Ends, ConstantTypes DEF Handlers
    <3>2. CASE calls' = UpTo(end)
      <4>1. handler # 0 => end <= handler
        BY <3>1, ConstantTypes DEF Handlers
      <4>2. handler = 0 => end = End(isBubbling)
        BY <3>1
      <4> HIDE DEF end
      <4>3. calls' \in Seq(Handlers)
        BY <3>1, <3>2, Prefix
      <4> QED BY <2>1, <3>1, <3>2, <4>1, <4>2, <4>3, ConstantTypes DEF Fire, Inv, TypeOK, Shape
    <3>3. CASE handler = Depth /\ calls' = UpTo(Depth + 1)
      <4>1. Depth + 1 \in 0..(2 * Depth) /\ Depth # 0
        BY ConstantTypes
      <4>2. calls' \in Seq(Handlers)
        BY <3>3, <4>1, Prefix
      <4> QED BY <2>1, <3>3, <4>1, <4>2, ConstantTypes DEF Fire, Inv, TypeOK, Shape
    <3> QED BY <2>1, <3>2, <3>3 DEF Fire
  <2>2. CASE UNCHANGED vars
    BY <2>2 DEF vars, Inv, TypeOK, Shape
  <2> QED BY <2>1, <2>2 DEF Next
<1>3. Inv => Safe
  <2> SUFFICES ASSUME Inv PROVE Safe
    OBVIOUS
  <2>1. PICK end \in 0..(2 * Depth) :
            /\ calls = UpTo(end)
            /\ count > 0 /\ stop = 0 => end = End(bubbles)
            /\ stop # 0 => (end <= stop \/ (stop = Depth /\ end = Depth + 1))
    BY DEF Inv, Shape
  <2>2. Len(calls) = end /\ DOMAIN calls = 1..end /\ \A i \in 1..end : calls[i] = i
    BY <2>1, Prefix
  <2>3. CalledOnce
    BY <2>2 DEF CalledOnce
  <2>4. InOrder
    BY <2>2, ConstantTypes DEF InOrder, IsCapture, Element
  <2>5. NoGaps
    BY <2>2, ConstantTypes DEF NoGaps
  <2>6. Stops
    BY <2>1, <2>2, ConstantTypes DEF Stops, Element, Inv, TypeOK, Handlers
  <2>7. Completes
    BY <2>1, <2>2 DEF Completes
  <2> QED BY <2>3, <2>4, <2>5, <2>6, <2>7 DEF Inv, Safe
<1> QED BY <1>1, <1>2, <1>3, PTL DEF Spec
=============================================================================
