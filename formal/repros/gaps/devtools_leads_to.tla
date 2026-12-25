-------------------------- MODULE devtools_leads_to --------------------------
(***************************************************************************)
(* `tla tlapm --nofp devtools_leads_to.tla` prints "All 9 obligations       *)
(* proved". `tlapm` fails the QED of both theorems, because under           *)
(* `NEW c \in S` it doesn't use a step at later moments.                    *)
(*                                                                         *)
(* The first theorem is true, since S is a constant: only the strength      *)
(* differs. The second is false when x goes from 0 to 1 and c = 0, so       *)
(* that proof is unsound. Both come from the bound of NEW, which tla-ts     *)
(* takes for an assumption that holds at every moment, also when it         *)
(* mentions a variable. Workaround: `NEW c`, with `[](c \in S)` in the      *)
(* antecedent, as in specs/devtools/LoadingProofs.tla.                      *)
(***************************************************************************)
EXTENDS TLAPS

CONSTANT S
VARIABLE x

THEOREM True ==
  ASSUME NEW c \in S
  PROVE WF_x(x' = 1) => (x = 0 ~> ~(x = 0))
<1>1. x = 0 => ENABLED <<x' = 1>>_x
  OMITTED
<1>2. x = 0 /\ <<x' = 1>>_x => ~(x = 0)'
  OBVIOUS
<1> QED BY <1>1, <1>2, PTL

THEOREM False == ASSUME NEW c \in {x} PROVE TRUE ~> c = x
<1>1. c = x
  OBVIOUS
<1> QED BY <1>1, PTL
=============================================================================
