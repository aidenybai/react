------------------------------ MODULE SSAProofs ------------------------------
EXTENDS SSA, TLAPS

ASSUME ConstantTypes == Entry \in Block /\ 0 \in Value

Sound == \A w \in Version : known[w] # None /\ held[w] # None => held[w] = known[w]

Inv == TypeOK /\ IsSSA /\ IsConstant /\ ReadsTheVariable /\ Sound

LEMMA NoneIsNoValue == None \notin Value /\ Any \notin Value /\ None # Any
  BY ValueType DEF None, Any

LEMMA LeaveType == ASSUME ProgramType, NEW b \in Block PROVE Leave(b) \in Version
  BY DEF ProgramType, Leave, Version

LEMMA VersionType ==
    ASSUME NEW b \in Block
    PROVE  <<"set", b>> \in Version /\ <<"phi", b>> \in Version /\ <<"set", b>> # <<"phi", b>>
  BY DEF Version

Start(v) ==
    /\ sets[Entry] \in {v, Any}
    /\ value = v
    /\ held = Started(v)

LEMMA StartIsRight ==
    ASSUME ProgramType, IsSSA, IsConstant, at = Entry, NEW v \in Value, Start(v)
    PROVE  TypeOK /\ ReadsTheVariable /\ Sound
<1>1. Leave(Entry) = <<"set", Entry>>
  BY DEF IsSSA, Leave
<1>2. <<"set", Entry>> \in Version
  BY ConstantTypes, VersionType
<1>3. held \in [Version -> Value \cup {None}] /\ held[<<"set", Entry>>] = v
  BY <1>2 DEF Start, Started
<1>4. TypeOK
  BY <1>3, ConstantTypes DEF TypeOK, Start
<1>5. ReadsTheVariable
  BY <1>1, <1>3 DEF ReadsTheVariable, Start
<1>6. ASSUME NEW w \in Version, known[w] # None, held[w] # None PROVE held[w] = known[w]
  <2>1. w = <<"set", Entry>>
    BY <1>6 DEF Start, Started
  <2>2. known[w] = sets[Entry]
    BY <1>6, <2>1, ConstantTypes DEF IsConstant
  <2>3. known[w] \in Value
    BY <1>6 DEF ProgramType
  <2> QED BY <2>1, <2>2, <2>3, <1>3, NoneIsNoValue DEF Start, Started
<1> QED BY <1>4, <1>5, <1>6 DEF Sound

LEMMA StartsRight ==
    ProgramType /\ IsSSA /\ IsConstant /\ at = Entry /\ (\E v \in Value : Start(v))
      => TypeOK /\ ReadsTheVariable /\ Sound
  BY StartIsRight

THEOREM Safety == Spec => []Inv
<1>1. Init => Inv
  <2> SUFFICES ASSUME Init PROVE Inv
    OBVIOUS
  <2>1. <<"set", Entry>> \in Version
    BY ConstantTypes, VersionType
  <2>2. ProgramType
    BY <2>1, ConstantTypes DEF Init, ProgramType
  <2>3. IsSSA
    BY ConstantTypes, NoneIsNoValue DEF Init, IsSSA
  <2>4. IsConstant
    BY VersionType DEF Init, IsConstant
  <2> QED BY <2>2, <2>3, <2>4, StartIsRight, ConstantTypes DEF Init, Inv, Start
<1>2. Inv /\ [Next]_vars => Inv'
  <2> SUFFICES ASSUME Inv, [Next]_vars PROVE Inv'
    OBVIOUS
  <2>1. CASE Compile
    <3>1. (ProgramType /\ IsSSA /\ IsConstant /\ at = Entry)'
      BY <2>1 DEF Compile, ProgramType, Inv, TypeOK
    <3>2. (\E v \in Value : Start(v))'
      BY <2>1 DEF Compile, Start, Started
    <3>3. (TypeOK /\ ReadsTheVariable /\ Sound)'
      BY <3>1, <3>2, StartsRight, PTL
    <3> QED BY <3>1, <3>3 DEF Inv
  <2>2. CASE Run
    <3> USE DEF Inv
    <3>1. at \in Block /\ at' \in Block /\ at' \in next[at] /\ ProgramType
      BY <2>2 DEF Run, TypeOK, ProgramType
    <3>2. value' \in Value
      BY <2>2, <3>1, NoneIsNoValue DEF Run, TypeOK, ProgramType
    <3>3. Leave(at) \in Version /\ held[Leave(at)] = value /\ value \in Value
      BY <3>1, LeaveType DEF ReadsTheVariable, TypeOK
    <3>4. held' \in [Version -> Value \cup {None}]
      BY <2>2, <3>2, <3>3 DEF Run, TypeOK
    <3>5. UNCHANGED compiled /\ Leave(at)' = Leave(at')
      BY <2>2 DEF Run, compiled, Leave
    <3>6. TypeOK'
      BY <2>2, <3>1, <3>2, <3>4, <3>5 DEF TypeOK, ProgramType, compiled, Run
    <3>7. (IsSSA /\ IsConstant)'
      BY <3>5 DEF IsSSA, IsConstant, compiled, Leave
    <3>8. <<"set", at'>> \in Version /\ <<"phi", at'>> \in Version /\ <<"set", at'>> # <<"phi", at'>>
      BY <3>1, VersionType
    <3>9. enter[at'] = IF at' \in phis THEN <<"phi", at'>> ELSE Leave(at)
      BY <3>1 DEF IsSSA
    <3>10. held'[Leave(at')] = value'
      <4>1. CASE sets[at'] # None
        BY <4>1, <2>2, <3>8 DEF Run, Leave
      <4>2. CASE sets[at'] = None /\ at' \in phis
        BY <4>2, <2>2, <3>3, <3>8, <3>9 DEF Run, Leave
      <4>3. CASE sets[at'] = None /\ at' \notin phis
        <5>1. Leave(at') = Leave(at) /\ value' = value
          BY <4>3, <2>2, <3>9 DEF Run, Leave
        <5> QED BY <5>1, <4>3, <2>2, <3>3 DEF Run
      <4> QED BY <4>1, <4>2, <4>3
    <3>11. ReadsTheVariable'
      BY <3>5, <3>10 DEF ReadsTheVariable
    <3>12. ASSUME NEW w \in Version, known[w] # None, held'[w] # None PROVE held'[w] = known[w]
      <4>1. CASE w = <<"set", at'>> /\ sets[at'] # None
        <5>1. known[w] = sets[at'] /\ known[w] \in Value
          BY <3>12, <4>1, <3>1 DEF IsConstant, ProgramType
        <5>2. value' = sets[at']
          BY <5>1, <4>1, <2>2, NoneIsNoValue DEF Run
        <5> QED BY <5>1, <5>2, <4>1, <2>2, <3>8 DEF Run
      <4>2. CASE w = <<"phi", at'>> /\ at' \in phis
        <5>1. known[Leave(at)] = known[w]
          BY <3>12, <4>2, <3>1 DEF IsConstant
        <5>2. held[Leave(at)] = known[Leave(at)]
          BY <5>1, <3>12, <3>3, NoneIsNoValue DEF Sound
        <5> QED BY <5>1, <5>2, <4>2, <2>2, <3>8 DEF Run
      <4>3. CASE ~(w = <<"set", at'>> /\ sets[at'] # None) /\ ~(w = <<"phi", at'>> /\ at' \in phis)
        BY <4>3, <3>12, <2>2 DEF Run, Sound
      <4> QED BY <4>1, <4>2, <4>3
    <3>13. Sound'
      BY <3>12, <3>5 DEF Sound, compiled
    <3> QED BY <3>6, <3>7, <3>11, <3>13
  <2>3. CASE UNCHANGED vars
    BY <2>3 DEF vars, compiled, Inv, TypeOK, ProgramType, IsSSA, IsConstant, Leave, ReadsTheVariable, Sound
  <2> QED BY <2>1, <2>2, <2>3 DEF Next
<1> QED BY <1>1, <1>2, PTL DEF Spec

THEOREM Spec => [](ReadsTheVariable /\ ConstantsAreRight)
<1>1. Inv => ReadsTheVariable /\ ConstantsAreRight
  <2> SUFFICES ASSUME Inv PROVE known[Leave(at)] # None => value = known[Leave(at)]
    BY DEF Inv, ConstantsAreRight, Sound
  <2>1. Leave(at) \in Version /\ value \in Value /\ held[Leave(at)] = value
    BY LeaveType DEF Inv, TypeOK, ReadsTheVariable
  <2> QED BY <2>1, NoneIsNoValue DEF Inv, Sound
<1> QED BY <1>1, Safety, PTL
=============================================================================
