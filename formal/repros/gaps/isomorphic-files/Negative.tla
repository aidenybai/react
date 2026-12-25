---------------- MODULE Negative ----------------
EXTENDS Integers
CONSTANT Steps
SomeSteps == {-1, 1}
VARIABLE total
Init == total = 0
Next == \E step \in Steps : total = 0 /\ total' = total + step
Spec == Init /\ [][Next]_total
=============================================================================
