---------------------------- MODULE FragmentRef -----------------------------
(***************************************************************************)
(* What is added to the ref of a <Fragment> is on each of its children,    *)
(* also on those that come later, and on nothing else.                     *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Count,  \* how many children there can be
    Kinds   \* how many listeners and observers there are

VARIABLES
    children,  \* those in the fragment
    added,     \* what the fragment has
    attached   \* what each child has

vars == <<children, added, attached>>

Children == 1..Count
Items == 1..Kinds

Expected(some, items) == [child \in Children |-> IF child \in some THEN items ELSE {}]

Init ==
    /\ children \in SUBSET Children
    /\ added = {}
    /\ attached = [child \in Children |-> {}]

Render(some) ==
    /\ children' = some
    /\ attached' = Expected(some, added)
    /\ UNCHANGED added

Add(item) ==
    /\ added' = added \cup {item}
    /\ attached' = Expected(children, added')
    /\ UNCHANGED children

Remove(item) ==
    /\ added' = added \ {item}
    /\ attached' = Expected(children, added')
    /\ UNCHANGED children

Next ==
    \/ \E some \in SUBSET Children : Render(some)
    \/ \E item \in Items : Add(item) \/ Remove(item)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ children \in SUBSET Children
    /\ added \in SUBSET Items
    /\ attached \in [Children -> SUBSET Items]

EachChildHasAll == \A child \in children : attached[child] = added

NothingLeaks == \A child \in Children \ children : attached[child] = {}
=============================================================================
