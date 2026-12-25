---------------- MODULE Letter ----------------
CONSTANT Names
VARIABLE name
Init == name = "none"
Next == name' \in Names
Spec == Init /\ [][Next]_name
=============================================================================
