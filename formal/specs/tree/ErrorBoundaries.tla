--------------------------- MODULE ErrorBoundaries ---------------------------
(***************************************************************************)
(* Error boundaries inside each other, where each has a component of its   *)
(* own next to the boundary inside it. Whatever a component throws, and    *)
(* when, goes to the nearest boundary above that can show its fallback.    *)
(* All that is inside of this boundary goes away with its state, and all   *)
(* that is outside stays as it is. If no boundary can, the root is empty.  *)
(***************************************************************************)
EXTENDS Integers

CONSTANT Count  \* boundaries, from the outermost to the innermost

Level == 1..Count

VARIABLES
    broken,  \* the boundaries whose fallback throws too
    failed,  \* the boundaries that show their fallback
    isDead,  \* whether an error got to the root
    marked   \* the components whose state has changed since they mounted

vars == <<broken, failed, isDead, marked>>

IsMounted(level) == ~isDead /\ \A boundary \in failed : level < boundary

Init ==
    /\ broken = {}
    /\ failed = {}
    /\ isDead = FALSE
    /\ marked = {}

(* Components change their state, and fallbacks start to throw or stop. *)
Change(components, fallbacks) ==
    /\ \A level \in components \cup fallbacks : IsMounted(level)
    /\ marked' = marked \cup components
    /\ broken' = (broken \ fallbacks) \cup (fallbacks \ broken)
    /\ UNCHANGED <<failed, isDead>>

IsCatcher(boundary, level) ==
    /\ boundary \in 1..level
    /\ boundary \notin broken
    /\ \A other \in 1..level : boundary < other => other \in broken

Throw(level) ==
    /\ IsMounted(level)
    /\ \/ \E boundary \in Level :
            /\ IsCatcher(boundary, level)
            /\ failed' = {boundary}
            /\ marked' = {other \in marked : other < boundary}
            /\ isDead' = FALSE
       \/ /\ 1..level \subseteq broken
          /\ isDead' = TRUE
          /\ failed' = {}
          /\ marked' = {}
    /\ UNCHANGED broken

(* The app renders the children of a boundary again, or the whole root. *)
Reset ==
    /\ failed # {} \/ isDead
    /\ failed' = {}
    /\ isDead' = FALSE
    /\ UNCHANGED <<broken, marked>>

Next ==
    \/ Reset
    \/ \E level \in Level : Throw(level)
    \/ \E components, fallbacks \in SUBSET Level : Change(components, fallbacks)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ broken \subseteq Level
    /\ failed \subseteq Level
    /\ isDead \in BOOLEAN
    /\ marked \subseteq Level

OneFallback == \A one, other \in failed : one = other

BrokenNeverCatches == failed \cap broken = {}

(* What an error removes has no state left that could come back. *)
RemovedIsForgotten == \A level \in marked : IsMounted(level)

(* An error, or a reset, leaves all that is outside of the boundary alone. *)
KeepsTheOutside ==
    [][\A level \in marked : IsMounted(level)' => level \in marked']_vars
=============================================================================
