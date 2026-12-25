---------------------- MODULE FragmentInstancesProofs ----------------------
EXTENDS FragmentInstances, TLAPS

Inv == TypeOK /\ OnlyMounted /\ HeardIsWanted

LEMMA Consequences == Inv => NoStranger /\ Quiet
  BY DEF Inv, HeardIsWanted, NoStranger, Quiet, Settled, Wanted

LEMMA Step == Inv /\ [Next]_vars => Inv'
<1> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
  OBVIOUS
<1>1. ASSUME NEW set \in SUBSET Fragments, Listen(set) PROVE Inv'
  <2>1. TypeOK' /\ OnlyMounted'
    BY <1>1 DEF Listen, Inv, TypeOK, OnlyMounted
  <2>2. HeardIsWanted'
    BY <1>1 DEF Listen, Inv, TypeOK, HeardIsWanted, Settled, Wanted, Heard
  <2> QED BY <2>1, <2>2 DEF Inv
<1>2. ASSUME NEW set \in SUBSET Fragments, Commit(set) PROVE Inv'
  <2>1. TypeOK' /\ OnlyMounted'
    BY <1>2 DEF Commit, Inv, TypeOK, OnlyMounted, Heard
  <2>2. stale' \subseteq Heard'
    BY <1>2 DEF Commit, Heard
  <2>3. ASSUME NEW f \in Fragments, NEW n \in Nodes, n \in heard'[f], <<f, n>> \notin stale'
        PROVE n \in Wanted(f)'
    <3>1. n \in heard[f] /\ <<f, n>> \in Heard
      BY <1>2, <2>3 DEF Commit, Heard
    <3>2. f \notin set /\ f \in inside'[n]
      BY <1>2, <2>3, <3>1 DEF Commit
    <3>3. f \in listening
      BY <1>2, <3>1 DEF Commit, Settled, Wanted
    <3> QED BY <1>2, <3>2, <3>3 DEF Commit, Wanted
  <2> QED BY <2>1, <2>2, <2>3 DEF Inv, HeardIsWanted
<1>3. ASSUME NEW f \in Fragments, NEW n \in Nodes, Drop(f, n) PROVE Inv'
  <2>1. TypeOK' /\ OnlyMounted'
    BY <1>3 DEF Drop, Inv, TypeOK, OnlyMounted
  <2>2. /\ \A g \in Fragments : g # f => heard'[g] = heard[g]
        /\ heard'[f] = heard[f] \ {n} \/ (n \in Wanted(f) /\ heard'[f] = heard[f])
    BY <1>3 DEF Drop, Inv, TypeOK
  <2>3. \A g \in Fragments : Wanted(g)' = Wanted(g)
    BY <1>3 DEF Drop, Wanted
  <2>4. stale' \subseteq Heard'
    BY <1>3, <2>2 DEF Drop, Inv, HeardIsWanted, Heard
  <2>5. ASSUME NEW g \in Fragments, NEW m \in Nodes, m \in heard'[g]
        PROVE m \in Wanted(g)' \/ <<g, m>> \in stale'
    <3>1. m \in heard[g] /\ (<<g, m>> = <<f, n>> => n \in Wanted(f))
      BY <2>2, <2>5
    <3> QED BY <1>3, <2>3, <3>1 DEF Drop, Inv, HeardIsWanted
  <2>6. HeardIsWanted'
    BY <2>4, <2>5 DEF HeardIsWanted
  <2> QED BY <2>1, <2>6 DEF Inv
<1>4. ASSUME NEW f \in Fragments, NEW n \in Nodes, Add(f, n) PROVE Inv'
  <2>1. TypeOK' /\ OnlyMounted'
    BY <1>4 DEF Add, Inv, TypeOK, OnlyMounted
  <2>2. \A g \in Fragments : heard'[g] = IF g = f THEN heard[f] \cup {n} ELSE heard[g]
    BY <1>4 DEF Add, Inv, TypeOK
  <2>3. HeardIsWanted'
    BY <1>4, <2>2 DEF Add, Inv, TypeOK, HeardIsWanted, Wanted, Heard
  <2> QED BY <2>1, <2>3 DEF Inv
<1>5. CASE UNCHANGED vars
  BY <1>5 DEF vars, Inv, TypeOK, OnlyMounted, HeardIsWanted, Wanted, Heard
<1> QED BY <1>1, <1>2, <1>3, <1>4, <1>5 DEF Next

THEOREM Safety == Spec => [](Inv /\ NoStranger /\ Quiet)
<1>1. Init => Inv
  BY DEF Init, Inv, TypeOK, OnlyMounted, HeardIsWanted, Heard
<1> QED BY <1>1, Step, Consequences, PTL DEF Spec
=============================================================================
