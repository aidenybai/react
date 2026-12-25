--------------------------- MODULE HookGuardProofs ---------------------------
EXTENDS HookGuard, SequenceTheorems, TLAPS

ASSUME MaxDepthType == MaxDepth \in Nat

Inv == TypeOK /\ DispatcherFitsStack /\ RejectedInBody

LEMMA Pushed ==
    ASSUME NEW s \in Seq(Kind), NEW k \in Kind
    PROVE  /\ Append(s, k) \in Seq(Kind)
           /\ Append(s, k) # <<>>
           /\ Append(s, k)[Len(Append(s, k))] = k
  OBVIOUS

LEMMA Popped ==
    ASSUME NEW s \in Seq(Kind), s # <<>>
    PROVE  SubSeq(s, 1, Len(s) - 1) \in Seq(Kind)
  OBVIOUS

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, DispatcherFitsStack, RejectedInBody, DispatcherOf
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2> USE DEF Inv, TypeOK, DispatcherFitsStack, RejectedInBody
  <2>1. CASE EnterBody
    <3>1. "body" \in Kind /\ "body" # "hook"
      BY DEF Kind
    <3> QED BY <2>1, <3>1, Pushed DEF EnterBody, DispatcherOf
  <2>2. CASE RejectBody
    <3>1. stack # <<>> /\ stack[Len(stack)] # "hook"
      BY <2>2 DEF RejectBody, DispatcherOf
    <3>2. Len(stack) \in 1..Len(stack)
      BY <3>1
    <3>3. stack[Len(stack)] \in Kind
      BY <3>2
    <3> QED BY <2>2, <3>1, <3>3 DEF RejectBody, Kind
  <2>3. CASE EnterHook
    <3>1. "hook" \in Kind
      BY DEF Kind
    <3> QED BY <2>3, <3>1, Pushed DEF EnterHook, DispatcherOf
  <2>4. CASE Leave
    <3>1. stack' \in Seq(Kind)
      BY <2>4, Popped DEF Leave
    <3> QED BY <2>4, <3>1 DEF Leave, DispatcherOf
  <2>5. CASE CallHook
    <3>1. CASE dispatcher = "guard"
      <4>1. stack # <<>> /\ stack[Len(stack)] # "hook"
        BY <3>1 DEF DispatcherOf
      <4>2. Len(stack) \in 1..Len(stack)
        BY <4>1
      <4>3. stack[Len(stack)] \in Kind
        BY <4>2
      <4> QED BY <2>5, <3>1, <4>1, <4>3 DEF CallHook, Kind
    <3>2. CASE dispatcher # "guard"
      BY <2>5, <3>2 DEF CallHook
    <3> QED BY <3>1, <3>2
  <2>6. CASE UNCHANGED vars
    BY <2>6 DEF vars, DispatcherOf
  <2> QED BY <2>1, <2>2, <2>3, <2>4, <2>5, <2>6 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec
=============================================================================
