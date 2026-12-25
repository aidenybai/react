-------------------------- MODULE FiberStackProofs --------------------------
EXTENDS FiberStack, TLAPS

(* What the cursors are at each depth: `current` is the depth after the last push. *)
At(depth) == IF depth = Len(stack) THEN current ELSE seen[depth + 1]

Inv ==
    /\ TypeOK
    /\ \A depth \in 1..Len(stack) :
         [At(depth) EXCEPT ![stack[depth].cursor] = stack[depth].value] = seen[depth]

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. ASSUME NEW cursor \in Cursor, NEW value \in Value, Push(cursor, value) PROVE Inv'
  <2>1. TypeOK'
    BY <1>1 DEF Inv, TypeOK, Push
  <2>2. ASSUME NEW depth \in 1..Len(stack')
        PROVE  [At(depth)' EXCEPT ![stack'[depth].cursor] = stack'[depth].value] = seen'[depth]
    <3>1. /\ Len(stack') = Len(stack) + 1 /\ Len(stack) \in Nat /\ Len(seen) = Len(stack)
          /\ current \in [Cursor -> Value]
      BY <1>1 DEF Inv, TypeOK, Push
    <3>2. CASE depth = Len(stack) + 1
      <4>1. stack'[depth] = [cursor |-> cursor, value |-> current[cursor]] /\ seen'[depth] = current
        BY <1>1, <3>1, <3>2 DEF Inv, TypeOK, Push
      <4>2. At(depth)' = [current EXCEPT ![cursor] = value]
        BY <1>1, <3>1, <3>2 DEF At, Push
      <4> QED BY <3>1, <4>1, <4>2
    <3>3. CASE depth \in 1..Len(stack)
      <4>1. stack'[depth] = stack[depth] /\ seen'[depth] = seen[depth]
        BY <1>1, <3>1, <3>3 DEF Inv, TypeOK, Push
      <4>2. At(depth)' = At(depth)
        BY <1>1, <3>1, <3>3 DEF At, Push, Inv, TypeOK
      <4> QED BY <3>3, <4>1, <4>2 DEF Inv
    <3> QED BY <3>1, <3>2, <3>3
  <2> QED BY <2>1, <2>2 DEF Inv
<1>2. CASE Pop
  <2> DEFINE last == Len(stack)
  <2>1. last \in Nat /\ last >= 1 /\ Len(seen) = last /\ Popped = seen[last]
    BY <1>2 DEF Inv, TypeOK, Pop, Popped, At
  <2>2. TypeOK'
    BY <1>2, <2>1 DEF Inv, TypeOK, Pop
  <2>3. ASSUME NEW depth \in 1..Len(stack')
        PROVE  [At(depth)' EXCEPT ![stack'[depth].cursor] = stack'[depth].value] = seen'[depth]
    <3>1. Len(stack') = last - 1 /\ depth \in 1..(last - 1)
      BY <1>2, <2>1 DEF Pop, Inv, TypeOK
    <3>2. stack'[depth] = stack[depth] /\ seen'[depth] = seen[depth]
      BY <1>2, <2>1, <3>1 DEF Pop, Inv, TypeOK
    <3>3. At(depth)' = At(depth)
      BY <1>2, <2>1, <3>1 DEF At, Pop, Inv, TypeOK
    <3> QED BY <3>1, <3>2, <3>3, <2>1 DEF Inv
  <2> QED BY <2>2, <2>3 DEF Inv
<1>3. CASE UNCHANGED vars
  BY <1>3 DEF vars, Inv, TypeOK, At
<1> QED BY <1>1, <1>2, <1>3 DEF Next

THEOREM Safety == Spec => []PopRestoresAll
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK
<1>2. Inv => PopRestoresAll
  BY DEF Inv, TypeOK, PopRestoresAll, Popped, At
<1> QED BY <1>1, <1>2, Step, PTL DEF Spec
=============================================================================
