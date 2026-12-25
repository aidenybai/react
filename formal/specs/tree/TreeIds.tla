------------------------------- MODULE TreeIds -------------------------------
(***************************************************************************)
(* `useId` names a component by its position in the tree. Each step from   *)
(* the root to it puts the index of the child, counted from 1, above the   *)
(* bits that the position has so far, in as many bits as that list of      *)
(* children needs. This follows two components: from the root to where     *)
(* their paths part, and then each on its own. They never get the same id, *)
(* for a tree of any depth and lists of any length.                        *)
(***************************************************************************)
EXTENDS Integers

CONSTANT
    Width,  \* 2 to the power of the bits that a step can take
    Limit   \* bounds the ids of a finite instance

VARIABLES
    phase,          \* "same", "apart", or "below" when the first is above the second
    first, unit,    \* the id of the first component, and the place value of its next step
    second, other,  \* the same of the second one
    split           \* the place value above the step in which the paths part

vars == <<phase, first, unit, second, other, split>>

Init ==
    /\ phase = "same"
    /\ first = 0 /\ second = 0
    /\ unit = 1 /\ other = 1
    /\ split = 1

(* Both take the same step, to child `slot` of a list whose indexes fit in `width`. *)
Together(width, slot) ==
    /\ phase = "same"
    /\ first' = first + slot * unit /\ second' = first'
    /\ unit' = unit * width /\ other' = unit'
    /\ UNCHANGED <<phase, split>>

(* They step to two children of one list. *)
Part(width, slot, otherSlot) ==
    /\ phase = "same"
    /\ slot # otherSlot
    /\ phase' = "apart"
    /\ first' = first + slot * unit /\ second' = first + otherSlot * unit
    /\ unit' = unit * width /\ other' = unit'
    /\ split' = unit'

(* The first component is reached, and the second one is below it. *)
Reach(width, slot) ==
    /\ phase = "same"
    /\ phase' = "below"
    /\ second' = second + slot * other
    /\ other' = other * width
    /\ UNCHANGED <<first, unit, split>>

StepFirst(width, slot) ==
    /\ phase = "apart"
    /\ first' = first + slot * unit
    /\ unit' = unit * width
    /\ UNCHANGED <<phase, second, other, split>>

StepSecond(width, slot) ==
    /\ phase \in {"apart", "below"}
    /\ second' = second + slot * other
    /\ other' = other * width
    /\ UNCHANGED <<phase, first, unit, split>>

Next ==
    \E width \in Width :
        \E slot \in 1..(width - 1) :
            \/ Together(width, slot)
            \/ \E otherSlot \in 1..(width - 1) : Part(width, slot, otherSlot)
            \/ Reach(width, slot)
            \/ StepFirst(width, slot)
            \/ StepSecond(width, slot)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ phase \in {"same", "apart", "below"}
    /\ first \in Nat /\ second \in Nat /\ split \in Nat
    /\ unit \in Nat \ {0} /\ other \in Nat \ {0}

NeverEqual == phase # "same" => first # second

(* Keeps the instance finite. *)
IsSmall == unit <= Limit /\ other <= Limit
=============================================================================
