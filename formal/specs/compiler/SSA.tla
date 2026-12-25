--------------------------------- MODULE SSA ---------------------------------
(***************************************************************************)
(* One variable of a function in static single assignment form. Each block *)
(* that assigns it makes a version, <<"set", block>>, and a block that is *)
(* reached with more than one version chooses in a phi, <<"phi", block>>.  *)
(* A run of the function shows that a read of the version that the compiler*)
(* chose gives the value of the variable, and that a version the compiler  *)
(* takes for a constant has that value.                                    *)
(***************************************************************************)
EXTENDS Integers

CONSTANTS Block, Entry, Value

None == -1  \* no value, or a block that doesn't assign the variable
Any == -2   \* a block that assigns a value known only at run time

ASSUME ValueType == Value \subseteq Nat

VARIABLES
    isCompiled,
    next,   \* the blocks that may run after each block
    sets,   \* what each block assigns
    phis,   \* the blocks with a phi
    enter,  \* the version at the start of each block
    known,  \* the constant of each version, or None
    at,     \* the block that ran last
    value,  \* the value of the variable
    held    \* the value of each version, or None

compiled == <<isCompiled, next, sets, phis, enter, known>>
vars == <<compiled, at, value, held>>

Version == {"set", "phi"} \X Block
Leave(b) == IF sets[b] = None THEN enter[b] ELSE <<"set", b>>

IsSSA ==
    /\ sets[Entry] # None
    /\ \A p \in Block : \A n \in next[p] :
         enter[n] = IF n \in phis THEN <<"phi", n>> ELSE Leave(p)

(* What constant propagation may take for a constant. *)
IsConstant ==
    \A b \in Block :
        /\ known[<<"set", b>>] # None => known[<<"set", b>>] = sets[b]
        /\ known[<<"phi", b>>] # None =>
             \A p \in Block : b \in next[p] => known[Leave(p)] = known[<<"phi", b>>]

ProgramType ==
    /\ isCompiled \in BOOLEAN
    /\ next \in [Block -> SUBSET (Block \ {Entry})]
    /\ sets \in [Block -> Value \cup {None, Any}]
    /\ phis \subseteq Block
    /\ enter \in [Block -> Version]
    /\ known \in [Version -> Value \cup {None}]

(* After `let x = v` in the first block. *)
Started(v) == [w \in Version |-> IF w = <<"set", Entry>> THEN v ELSE None]

Init ==
    /\ isCompiled = FALSE
    /\ next = [b \in Block |-> {}]
    /\ sets = [b \in Block |-> IF b = Entry THEN 0 ELSE None]
    /\ phis = {}
    /\ enter = [b \in Block |-> <<"set", Entry>>]
    /\ known = [w \in Version |-> None]
    /\ at = Entry
    /\ value = 0
    /\ held = Started(0)

(* The compiler gets a function. *)
Compile ==
    /\ ~isCompiled
    /\ isCompiled' = TRUE
    /\ next' \in [Block -> SUBSET (Block \ {Entry})]
    /\ sets' \in [Block -> Value \cup {None, Any}]
    /\ phis' \in SUBSET Block
    /\ enter' \in [Block -> Version]
    /\ IsSSA'
    /\ known' \in [Version -> Value \cup {None}]
    /\ IsConstant'
    /\ \E v \in Value :
         /\ sets'[Entry] \in {v, Any}
         /\ value' = v
         /\ held' = Started(v)
    /\ UNCHANGED at

Run ==
    /\ isCompiled
    /\ UNCHANGED compiled
    /\ at' \in next[at]
    /\ value' \in (IF sets[at'] = None THEN {value} ELSE IF sets[at'] = Any THEN Value ELSE {sets[at']})
    /\ \E last \in {held[Leave(at)]} :
         held' = [w \in Version |->
           IF w = <<"set", at'>> /\ sets[at'] # None THEN value'
           ELSE IF w = <<"phi", at'>> /\ at' \in phis THEN last
           ELSE held[w]]

Next == Compile \/ Run

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ ProgramType
    /\ ~isCompiled => at = Entry
    /\ at \in Block
    /\ value \in Value
    /\ held \in [Version -> Value \cup {None}]

ReadsTheVariable == held[Leave(at)] = value

ConstantsAreRight ==
    /\ \A w \in Version : known[w] # None /\ held[w] # None => held[w] = known[w]
    /\ known[Leave(at)] # None => value = known[Leave(at)]
=============================================================================
