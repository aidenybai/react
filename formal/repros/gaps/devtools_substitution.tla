---- MODULE devtools_substitution ----
EXTENDS Naturals
CONSTANT Limit
VARIABLE count
Two == 2
Init == count = 0
Next == count < Limit /\ count' = count + 1
Spec == Init /\ [][Next]_count
====
