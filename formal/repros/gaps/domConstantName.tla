---- MODULE domConstantName ----
EXTENDS Naturals
CONSTANT Slots
VARIABLE count
Init == count = 0
Next == count < Slots /\ count' = count + 1
Spec == Init /\ [][Next]_count
====
