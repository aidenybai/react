--------------------------- MODULE DeferredHidden ---------------------------
(***************************************************************************)
(* A deferred value in a tree that opens and closes.  When it opens, it    *)
(* shows the initial value or a value.  From then on values only get newer.*)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit
ASSUME ConstantType == Limit \in Nat

VARIABLES
    typed,  \* the text that the user typed
    text,   \* the text on the screen
    open,   \* whether the tree shows
    body,   \* "none" before its first render, then "initial" or "value"
    value   \* the value, or 0

vars == <<typed, text, open, body, value>>

Init == typed = 0 /\ text = 0 /\ open = FALSE /\ body = "none" /\ value = 0

Keeps == open /\ body = "value"

Work ==
    /\ text' \in text..typed'
    /\ open' \in BOOLEAN
    /\ body' \in {"none", "initial", "value"}
    /\ open' => body' # "none"
    /\ value' \in 0..text'
    /\ body' # "value" => value' = 0
    /\ Keeps /\ open' => body' = "value" /\ value' >= value

Next ==
    /\ typed' \in {typed, typed + 1} /\ typed' <= Limit
    /\ Work

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ typed \in 0..Limit /\ text \in 0..typed /\ value \in 0..text
    /\ open \in BOOLEAN /\ body \in {"none", "initial", "value"}

OpenShowsSomething == open => body # "none"

OnlyValuesHaveOne == body # "value" => value = 0

GetsNewer == [][Keeps /\ open' => body' = "value" /\ value' >= value]_vars
=============================================================================
