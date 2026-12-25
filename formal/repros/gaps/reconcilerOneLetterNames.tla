---------------------- MODULE reconcilerOneLetterNames ----------------------
EXTENDS Naturals
CONSTANT Name
VARIABLE count
Init == count = [name \in Name |-> 0]
Next == \E name \in Name : count' = [count EXCEPT ![name] = 1]
Spec == Init /\ [][Next]_count
================================================================================
