------------------------- MODULE ViewTransitionWait -------------------------
(***************************************************************************)
(* What a view transition waits for.  Once the browser has its picture of  *)
(* the old page, the page changes, and the animation begins when a new     *)
(* font and the images in the window have loaded, or after a time.  Other  *)
(* things, such as an image outside of the window, hold nothing up.        *)
(***************************************************************************)
CONSTANT Things, Awaited

VARIABLES
    phase,    \* "old" page, "asked", "changed" page, "animates", "over"
    pending,  \* what hasn't loaded yet
    late      \* whether the time was over first

vars == <<phase, pending, late>>

Phases == {"old", "asked", "changed", "animates", "over"}
IsHeldUp(things) == things \cap Awaited # {}

Init ==
    /\ phase = "old"
    /\ pending = {}
    /\ late = FALSE

Ask(things) ==
    /\ phase = "old"
    /\ phase' = "asked"
    /\ pending' = things
    /\ UNCHANGED late

Change ==
    /\ phase = "asked"
    /\ phase' = IF IsHeldUp(pending) THEN "changed" ELSE "animates"
    /\ UNCHANGED <<pending, late>>

Load(thing) ==
    /\ thing \in pending
    /\ pending' = pending \ {thing}
    /\ phase' = IF phase = "changed" /\ ~IsHeldUp(pending')
                THEN "animates" ELSE phase
    /\ UNCHANGED late

Expire ==
    /\ phase = "changed"
    /\ phase' = "animates"
    /\ late' = TRUE
    /\ UNCHANGED pending

Finish ==
    /\ phase = "animates"
    /\ phase' = "over"
    /\ UNCHANGED <<pending, late>>

(* An urgent update takes the place of the change, without an animation. *)
Urge ==
    /\ phase \in {"asked", "changed"}
    /\ phase' = "over"
    /\ pending' = {}
    /\ UNCHANGED late

Next ==
    \/ \E things \in SUBSET Things : Ask(things)
    \/ Change
    \/ \E thing \in Things : Load(thing)
    \/ Expire
    \/ Finish
    \/ Urge

Spec == Init /\ [][Next]_vars /\ WF_vars(Change) /\ WF_vars(Expire) /\ WF_vars(Finish)

TypeOK ==
    /\ phase \in Phases
    /\ pending \subseteq Things
    /\ late \in BOOLEAN

(* Nothing comes in during the animation, unless it took too long. *)
NothingFlickers == phase = "animates" /\ ~late => ~IsHeldUp(pending)
WaitsForAReason == phase = "changed" => IsHeldUp(pending)

Inv == TypeOK /\ NothingFlickers /\ WaitsForAReason

Ends == phase = "asked" ~> phase = "over"
=============================================================================
