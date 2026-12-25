------------------------------- MODULE Scopes -------------------------------
(***************************************************************************)
(* Reactive scopes are ranges of instructions, <<start, end>> without the  *)
(* end. Each becomes an `if` block, so two of them have to be nested or    *)
(* apart. The compiler joins two that cross into one that has both.        *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS Last, Original

ASSUME OriginalType == Last \in Nat /\ Original \subseteq (0..Last) \X (0..Last)

VARIABLE scopes

IsApart(a, b) == a[2] <= b[1] \/ b[2] <= a[1]
IsInside(a, b) == b[1] <= a[1] /\ a[2] <= b[2]
Crosses(a, b) == ~IsApart(a, b) /\ ~IsInside(a, b) /\ ~IsInside(b, a)

Min(a, b) == IF a <= b THEN a ELSE b
Max(a, b) == IF a <= b THEN b ELSE a
Join(a, b) == <<Min(a[1], b[1]), Max(a[2], b[2])>>

Init == scopes = Original

Merge ==
    \E a, b \in scopes :
        /\ Crosses(a, b)
        /\ scopes' = (scopes \ {a, b}) \cup {Join(a, b)}

Spec == Init /\ [][Merge]_scopes /\ WF_scopes(Merge)
-----------------------------------------------------------------------------
TypeOK == scopes \subseteq (0..Last) \X (0..Last)

(* A value is still made and changed inside one scope. *)
KeepsEachScope == \A o \in Original : \E s \in scopes : IsInside(o, s)

IsNested == \A a, b \in scopes : IsApart(a, b) \/ IsInside(a, b) \/ IsInside(b, a)

EndsNested == <>[]IsNested

(* For Scopes.cfg. *)
SevenScopes == {<<0, 3>>, <<1, 2>>, <<2, 5>>, <<4, 6>>, <<6, 9>>, <<7, 8>>, <<3, 7>>}
=============================================================================
