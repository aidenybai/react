---------------------------- MODULE Stylesheets -----------------------------
(***************************************************************************)
(* Stylesheets with a precedence.  Each is in the document at most once,   *)
(* those with one precedence are together, a new one comes after the       *)
(* others of its precedence, and a new precedence comes last.  A transition*)
(* shows content when its stylesheets have loaded.                         *)
(***************************************************************************)
EXTENDS Naturals, Sequences

CONSTANTS
    Count,  \* how many stylesheets there are
    Limit   \* how many updates there are

VARIABLES
    order,    \* the stylesheets in the document
    loaded,   \* those whose file has come
    asked,    \* what each update until now wants on the screen, and nothing at first
    shown,    \* those whose content is on the screen
    hurried,  \* those that a timeout showed without waiting
    updates

vars == <<order, loaded, asked, shown, hurried, updates>>

Sheets == 1..Count

(* The first two have one precedence, and the others the next one. *)
Precedence(sheet) == (sheet + 1) \div 2

Orders ==
    {list \in UNION {[1..length -> Sheets] : length \in 0..Count} :
        \A i, j \in DOMAIN list : list[i] = list[j] => i = j}

IsBefore(one, two, list) ==
    \E i, j \in DOMAIN list : i < j /\ list[i] = one /\ list[j] = two

Range(list) == {list[i] : i \in DOMAIN list}

Grouped(list) ==
    \A i, j, k \in DOMAIN list :
        i < j /\ j < k /\ Precedence(list[i]) = Precedence(list[k])
            => Precedence(list[j]) = Precedence(list[i])

(* What an insertion of stylesheets may make of the document. *)
Extends(old, new) ==
    /\ new \in Orders
    /\ Grouped(new)
    /\ Range(old) \subseteq Range(new)
    /\ \A i, j \in DOMAIN old : i < j => IsBefore(old[i], old[j], new)
    /\ \A i \in DOMAIN old : \A sheet \in Range(new) \ Range(old) :
           \/ Precedence(sheet) = Precedence(old[i])
           \/ \A j \in DOMAIN old : Precedence(old[j]) # Precedence(sheet)
           => IsBefore(old[i], sheet, new)

Init ==
    /\ order = <<>>
    /\ loaded = {}
    /\ asked = {{}}
    /\ shown = {}
    /\ hurried = {}
    /\ updates = 0

(* React may insert what it needs, and show all that an update wants. While an update waits, an
   older one may still get ready. *)
React(isHurried) ==
    /\ \E list \in Orders : Extends(order, list) /\ order' = list
    /\ Range(order') \subseteq Range(order) \cup UNION asked'
    /\ \/ shown' = shown /\ hurried' = hurried
       \/ \E sheets \in asked' :
              /\ shown' = sheets
              /\ sheets \subseteq Range(order')
              /\ hurried' = IF isHurried THEN hurried \cup sheets ELSE hurried
              /\ isHurried \/ sheets \ hurried \subseteq loaded'

Update(sheets) ==
    /\ updates < Limit
    /\ updates' = updates + 1
    /\ asked' = asked \cup {sheets}
    /\ loaded' = loaded
    /\ React(FALSE)

Load(sheet) ==
    /\ loaded' = loaded \cup {sheet}
    /\ UNCHANGED <<asked, updates>>
    /\ React(FALSE)

Work(isTimeout) == UNCHANGED <<asked, loaded, updates>> /\ React(isTimeout)

Next ==
    \/ \E sheets \in SUBSET Sheets : Update(sheets)
    \/ \E sheet \in Sheets : Load(sheet)
    \/ \E isTimeout \in BOOLEAN : Work(isTimeout)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ order \in Orders
    /\ loaded \in SUBSET Sheets
    /\ asked \in SUBSET SUBSET Sheets
    /\ shown \in SUBSET Sheets
    /\ hurried \in SUBSET Sheets
    /\ updates \in 0..Limit

IsGrouped == Grouped(order)

(* No content without its stylesheet, and none before it has loaded. *)
IsStyled == shown \subseteq Range(order) /\ shown \ hurried \subseteq loaded

NeverRemoves == [][Range(order) \subseteq Range(order')]_vars
=============================================================================
