------------------------------ MODULE HookGuard ------------------------------
(***************************************************************************)
(* A compiled function that checks its hooks at run time. While its body   *)
(* runs, the dispatcher is one whose hooks throw. Around each hook that    *)
(* the compiler saw, the function puts the dispatcher of React back.       *)
(* `stack` has the functions (`body`) and hook calls (`hook`) that run.    *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS MaxDepth

VARIABLES
    stack,       \* what runs, the innermost last
    dispatcher,  \* "react", or "guard" whose hooks throw
    isRejected   \* the last call of a hook threw

vars == <<stack, dispatcher, isRejected>>

Kind == {"body", "hook"}
DispatcherOf(s) == IF s = <<>> \/ s[Len(s)] = "hook" THEN "react" ELSE "guard"

Init ==
    /\ stack = <<>>
    /\ dispatcher = "react"
    /\ isRejected = FALSE

(* React, or a hook call that the compiler saw, runs a compiled function. *)
EnterBody ==
    /\ Len(stack) < MaxDepth
    /\ dispatcher = "react"
    /\ stack' = Append(stack, "body")
    /\ dispatcher' = "guard"
    /\ isRejected' = FALSE

(* The body itself calls a compiled hook or component, unseen by the compiler. *)
RejectBody ==
    /\ Len(stack) < MaxDepth
    /\ dispatcher = "guard"
    /\ isRejected' = TRUE
    /\ UNCHANGED <<stack, dispatcher>>

EnterHook ==
    /\ Len(stack) \in 1..(MaxDepth - 1)
    /\ dispatcher = "guard"
    /\ stack' = Append(stack, "hook")
    /\ dispatcher' = "react"
    /\ isRejected' = FALSE

Leave ==
    /\ stack # <<>>
    /\ stack' = SubSeq(stack, 1, Len(stack) - 1)
    /\ dispatcher' = DispatcherOf(stack')
    /\ isRejected' = FALSE

CallHook ==
    /\ isRejected' = (dispatcher = "guard")
    /\ UNCHANGED <<stack, dispatcher>>

Next == EnterBody \/ RejectBody \/ EnterHook \/ Leave \/ CallHook

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ stack \in Seq(Kind)
    /\ dispatcher \in {"react", "guard"}
    /\ isRejected \in BOOLEAN

(* A hook works at the places where the compiler saw a hook, and only there. *)
DispatcherFitsStack == dispatcher = DispatcherOf(stack)

RejectedInBody == isRejected => stack # <<>> /\ stack[Len(stack)] = "body"
=============================================================================
