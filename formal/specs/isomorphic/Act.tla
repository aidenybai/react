-------------------------------- MODULE Act --------------------------------
(***************************************************************************)
(* The queue of `act`.  While a scope is open, renderers put their tasks    *)
(* there and not in the scheduler.  Nested scopes share the queue, and only *)
(* the end of the outermost one runs it.  An awaited scope is done when     *)
(* every task has run, also those that came during the flush.  No callback  *)
(* throws here.                                                             *)
(***************************************************************************)
EXTENDS Integers, Sequences

CONSTANTS Limit, Depth  \* how many tasks there are, and how many scopes are open at once

ASSUME Types == Limit \in Nat /\ Depth \in Nat

VARIABLES
    scopes,     \* how many async scopes are open
    phase,      \* "idle", "open", or "flushing" while the await isn't over
    installed,  \* whether renderers see the queue
    queue,      \* the tasks that wait, numbered in the order in which they came
    ran,        \* the tasks that ran, in order
    done        \* how many outermost scopes ended

vars == <<scopes, phase, installed, queue, ran, done>>

Made == Len(ran) + Len(queue)
From(first, last) == [n \in 1..(last - first) |-> first + n]

Init == /\ scopes = 0 /\ phase = "idle" /\ installed = FALSE
        /\ queue = <<>> /\ ran = <<>> /\ done = 0

(* The tasks up to `last` run, and add tasks until there are `made`. *)
Flush(last, made) ==
    /\ ran' = From(0, last)
    /\ queue' = From(last, made)

(* A renderer schedules a task. *)
Schedule ==
    /\ installed
    /\ Made < Limit
    /\ queue' = From(Len(ran), Made + 1)
    /\ UNCHANGED <<scopes, phase, installed, ran, done>>

(* A scope whose callback is not async, with `count` tasks. *)
SyncOutermost(count, made) ==
    /\ phase = "idle"
    /\ made \in (Made + count)..Limit
    /\ Flush(made, made)
    /\ done' = done + 1
    /\ UNCHANGED <<scopes, phase, installed>>

SyncNested(count) ==
    /\ phase = "open"
    /\ Made + count <= Limit
    /\ queue' = From(Len(ran), Made + count)
    /\ UNCHANGED <<scopes, phase, installed, ran, done>>

Open ==
    /\ phase \in {"idle", "open"}
    /\ scopes < Depth
    /\ scopes' = scopes + 1
    /\ phase' = "open"
    /\ installed' = TRUE
    /\ UNCHANGED <<queue, ran, done>>

CloseNested ==
    /\ scopes > 1
    /\ scopes' = scopes - 1
    /\ UNCHANGED <<phase, installed, queue, ran, done>>

(* A flush stops at a task that suspends, which runs again later. *)
SomeFlush ==
    \E last \in Len(ran)..Limit : \E made \in last..Limit :
        /\ made >= Made
        /\ Flush(last, made)

CloseOutermost ==
    /\ scopes = 1
    /\ scopes' = 0
    /\ phase' = "flushing"
    /\ SomeFlush
    /\ UNCHANGED <<installed, done>>

(* A macrotask looks for more work, and ends the scope when it finds none. *)
Continue ==
    /\ phase = "flushing"
    /\ \/ /\ queue # <<>>
          /\ SomeFlush
          /\ UNCHANGED <<scopes, phase, installed, done>>
       \/ /\ queue = <<>>
          /\ phase' = "idle"
          /\ installed' = FALSE
          /\ done' = done + 1
          /\ UNCHANGED <<scopes, queue, ran>>

Next ==
    \/ Schedule \/ Open \/ CloseNested \/ CloseOutermost \/ Continue
    \/ \E count \in 0..Limit : SyncNested(count) \/ \E made \in 0..Limit : SyncOutermost(count, made)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ scopes \in Nat /\ installed \in BOOLEAN /\ done \in Nat
    /\ phase \in {"idle", "open", "flushing"}
    /\ queue \in Seq(Nat) /\ ran \in Seq(Nat)

(* Each task runs once, in the order in which they came. *)
InOrder ==
    /\ \A n \in 1..Len(ran) : ran[n] = n
    /\ \A n \in 1..Len(queue) : queue[n] = Len(ran) + n

(* Outside `act`, nothing waits and renderers use the scheduler. *)
LeavesNothing ==
    /\ phase = "idle" <=> ~installed
    /\ phase = "idle" => queue = <<>>
    /\ phase = "open" <=> scopes > 0

(* No task of an open scope runs before the outermost one ends. *)
WaitsForOutermost == [][scopes > 0 /\ scopes' > 0 => ran' = ran]_vars

(* For a finite search. *)
Small == done <= 1 /\ Made <= 3
=============================================================================
