---------------------------- MODULE Names ----------------------------
EXTENDS Naturals
CONSTANT Name
VARIABLE on
Init == on = [n \in Name |-> FALSE]
Next == \E n \in Name : on' = [on EXCEPT ![n] = TRUE]
Spec == Init /\ [][Next]_on
=============================================================================
