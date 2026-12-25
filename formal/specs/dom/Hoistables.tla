----------------------------- MODULE Hoistables -----------------------------
(***************************************************************************)
(* What components put into the <head>.  A <title> or <meta> is there for  *)
(* as long as its component.  A script, a style or a preload is there      *)
(* once, however many components and calls want it, and may stay after     *)
(* them.                                                                   *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Owned,   \* how many components have a tag of their own
    Shared,  \* how many things two components want together
    Limit    \* how many steps there are

VARIABLES
    mounted,  \* the components: 1..Owned, and two for each shared thing
    own,      \* how many tags each component of the first kind has
    shared,   \* how many tags each shared thing has
    steps

vars == <<mounted, own, shared, steps>>

Owners == 1..Owned
Things == 1..Shared
Components == Owners \cup {Owned + thing : thing \in 1..(2 * Shared)}
Wants(some, thing) == Owned + thing \in some \/ Owned + Shared + thing \in some

Tags(some) == [owner \in Owners |-> IF owner \in some THEN 1 ELSE 0]

Init ==
    /\ mounted = {}
    /\ own = Tags({})
    /\ shared = [thing \in Things |-> 0]
    /\ steps = 0

Step == steps < Limit /\ steps' = steps + 1

(* Something shared comes when it is wanted, and may go or stay when it isn't. *)
Share(some) ==
    /\ shared' \in [Things -> 0..1]
    /\ \A thing \in Things :
           /\ Wants(some, thing) => shared'[thing] = 1
           /\ shared[thing] = 0 /\ ~Wants(some, thing) => shared'[thing] = 0

Render(some) ==
    /\ Step
    /\ mounted' = some
    /\ own' = Tags(some)
    /\ Share(some)

(* `preinit` and `preload` put it there for components that come later. *)
Call(thing) ==
    /\ Step
    /\ shared' = [shared EXCEPT ![thing] = 1]
    /\ UNCHANGED <<mounted, own>>

Next ==
    \/ \E some \in SUBSET Components : Render(some)
    \/ \E thing \in Things : Call(thing)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ mounted \in SUBSET Components
    /\ own \in [Owners -> Nat]
    /\ shared \in [Things -> Nat]
    /\ steps \in 0..Limit

EachHasItsTag == \A owner \in Owners : own[owner] = (IF owner \in mounted THEN 1 ELSE 0)

NoDuplicates == \A thing \in Things : shared[thing] <= 1

IsThereWhenWanted == \A thing \in Things : Wants(mounted, thing) => shared[thing] = 1
=============================================================================
