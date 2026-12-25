----------------------- MODULE compilerCfgDefinition -----------------------
EXTENDS Naturals
CONSTANT Items
VARIABLE item
Few == {1}
Init == item \in Items
Next == UNCHANGED item
=============================================================================
