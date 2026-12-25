---- MODULE compilerCfgString ----
EXTENDS Naturals
CONSTANT Item
VARIABLE known
Init == known = {}
Next == \E i \in Item : known' = known \cup {i}
Spec == Init /\ [][Next]_known
====
