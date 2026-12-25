------------------------------- MODULE Bridge -------------------------------
(***************************************************************************)
(* One direction of the bridge between the page and DevTools. `send` puts  *)
(* messages in a queue, and a microtask passes the queue to the wall, which *)
(* may send more messages while it gets them. The wall gets every message  *)
(* once and in order, and nothing after the message that ends the bridge.  *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANT Limit  \* how many messages are sent

VARIABLES
    sent,       \* every message so far
    wall,       \* what the wall got
    queue,      \* what waits
    scheduled,  \* whether a microtask will pass on the queue
    down        \* whether the bridge was shut down

vars == <<sent, wall, queue, scheduled, down>>

(* The wall answers "ask" with "answer", in the same call. *)
Message == {"tell", "ask", "answer", "shutdown"}

IsAsk(message) == message = "ask"
Answers(messages) == [n \in 1..Len(SelectSeq(messages, IsAsk)) |-> "answer"]

Init ==
    /\ sent = <<>>
    /\ wall = <<>>
    /\ queue = <<>>
    /\ scheduled = FALSE
    /\ down = FALSE

Send(message) ==
    /\ ~down
    /\ Len(sent) < Limit
    /\ sent' = Append(sent, message)
    /\ queue' = Append(queue, message)
    /\ scheduled' = TRUE
    /\ UNCHANGED <<wall, down>>

Flush ==
    /\ scheduled
    /\ sent' = sent \o Answers(queue)
    /\ wall' = (wall \o queue) \o Answers(queue)
    /\ queue' = <<>>
    /\ scheduled' = FALSE
    /\ UNCHANGED down

(* It doesn't wait for the microtask, which then finds an empty queue. *)
Shutdown ==
    /\ ~down
    /\ sent' = Append(sent, "shutdown")
    /\ wall' = wall \o Append(queue, "shutdown")
    /\ queue' = <<>>
    /\ scheduled' = FALSE
    /\ down' = TRUE

Next == (\E message \in {"tell", "ask"} : Send(message)) \/ Flush \/ Shutdown

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ sent \in Seq(Message)
    /\ wall \in Seq(Message)
    /\ queue \in Seq(Message)
    /\ scheduled \in BOOLEAN
    /\ down \in BOOLEAN

(* Nothing is lost, repeated or out of order. *)
InOrder == sent = wall \o queue

(* A message never waits without a microtask for it. *)
NeverStuck == queue # <<>> => scheduled

EndsWithShutdown ==
    down => /\ queue = <<>>
            /\ ~scheduled
            /\ wall # <<>>
            /\ wall[Len(wall)] = "shutdown"
=============================================================================
