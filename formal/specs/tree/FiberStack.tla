----------------------------- MODULE FiberStack -----------------------------
(***************************************************************************)
(* The stack of the render phase. Every context that depends on where the  *)
(* render is, such as the values of providers, the namespace, the nearest  *)
(* boundary and whether the tree is hidden, is a cursor. All cursors share *)
(* one stack, which only keeps the value that each push replaced. As long  *)
(* as pops come in the reverse order of the pushes, all cursors are back   *)
(* where they were, for any number of them.                                *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS Cursor, Value, Limit

VARIABLES
    current,  \* the value of each cursor
    stack,    \* the replaced values, each with its cursor
    seen      \* what all cursors were before each push, for the property only

vars == <<current, stack, seen>>

Init ==
    /\ current \in [Cursor -> Value]
    /\ stack = <<>>
    /\ seen = <<>>

Push(cursor, value) ==
    /\ Len(stack) < Limit
    /\ stack' = Append(stack, [cursor |-> cursor, value |-> current[cursor]])
    /\ seen' = Append(seen, current)
    /\ current' = [current EXCEPT ![cursor] = value]

Popped == [current EXCEPT ![stack[Len(stack)].cursor] = stack[Len(stack)].value]

Pop ==
    /\ stack # <<>>
    /\ current' = Popped
    /\ stack' = SubSeq(stack, 1, Len(stack) - 1)
    /\ seen' = SubSeq(seen, 1, Len(seen) - 1)

Next == Pop \/ \E cursor \in Cursor, value \in Value : Push(cursor, value)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ current \in [Cursor -> Value]
    /\ stack \in Seq([cursor : Cursor, value : Value])
    /\ seen \in Seq([Cursor -> Value])
    /\ Len(seen) = Len(stack)

PopRestoresAll == stack # <<>> => Popped = seen[Len(seen)]
=============================================================================
