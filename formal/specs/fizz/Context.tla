------------------------------ MODULE Context -------------------------------
(* The stack of contexts of a server render. Tasks of one request render in turns, so the stack  *)
(* is a tree of snapshots: a task that suspends keeps its node, and a switch to a node gives each *)
(* context the value that the node sees. The value of a context is read from the context itself,  *)
(* so it has to be right at every moment.                                                        *)
EXTENDS Naturals, Sequences

CONSTANTS
    Contexts,
    MaxNodes \* how many providers a finite instance renders

ASSUME Bounds == MaxNodes \in Nat

VARIABLES
    parents,  \* the node around each node, or 0
    owners,   \* the context whose provider made the node
    active,   \* the node of the task that renders, or 0
    hidden,   \* the value that each node replaced
    views,    \* what each node saw when it started: the value of every context
    current   \* the value of each context: the node that gave it, or 0 for the default

vars == <<parents, owners, active, hidden, views, current>>

Nodes == 1..Len(parents)

Defaults == [context \in Contexts |-> 0]

(* The values that a task with `node` has to see. *)
View(node) == IF node = 0 THEN Defaults ELSE views[node]

Init ==
    /\ parents = <<>>
    /\ owners = <<>>
    /\ active = 0
    /\ hidden = <<>>
    /\ views = <<>>
    /\ current = Defaults

(* A provider starts to render. *)
Push(context) ==
    /\ Len(parents) < MaxNodes
    /\ parents' = Append(parents, active)
    /\ owners' = Append(owners, context)
    /\ active' = Len(parents) + 1
    /\ hidden' = Append(hidden, current[context])
    /\ current' = [current EXCEPT ![context] = Len(parents) + 1]
    /\ views' = Append(views, current')

(* A provider is done. It puts back the one value that it replaced. *)
Pop ==
    /\ active # 0
    /\ active' = parents[active]
    /\ current' = [current EXCEPT ![owners[active]] = hidden[active]]
    /\ UNCHANGED <<parents, owners, hidden, views>>

(* Another task goes on. *)
Switch(node) ==
    /\ active' = node
    /\ current' = View(node)
    /\ UNCHANGED <<parents, owners, hidden, views>>

Next ==
    \/ \E context \in Contexts : Push(context)
    \/ Pop
    \/ \E node \in 0..Len(parents) : Switch(node)

Spec == Init /\ [][Next]_vars

TypeOK ==
    /\ parents \in Seq(Nat)
    /\ owners \in Seq(Contexts)
    /\ hidden \in Seq(Nat)
    /\ views \in Seq([Contexts -> Nat])
    /\ Len(owners) = Len(parents) /\ Len(hidden) = Len(parents) /\ Len(views) = Len(parents)
    /\ active \in 0..Len(parents)
    /\ current \in [Contexts -> Nat]
    /\ \A node \in Nodes : parents[node] \in 0..(node - 1)

(* A node sees what the node around it sees, and its own value. *)
ViewsNest ==
    \A node \in Nodes :
        /\ views[node] = [View(parents[node]) EXCEPT ![owners[node]] = node]
        /\ hidden[node] = View(parents[node])[owners[node]]

(* Whatever ran in between, a task reads the values that it saw when it started. *)
ReadsItsView == current = View(active)
=============================================================================
