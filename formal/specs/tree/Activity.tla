------------------------------ MODULE Activity ------------------------------
(***************************************************************************)
(* An Activity that hides and shows its content. Its content keeps its     *)
(* state and its nodes while it is hidden, its effects are off meanwhile,  *)
(* and it may render late. But when it is on the screen it is never behind *)
(* the rest of the page, however the updates of both and the changes of    *)
(* its mode are ordered.                                                   *)
(***************************************************************************)
EXTENDS Naturals

CONSTANT Limit  \* how many updates, and how many changes of the mode, there are

VARIABLES
    updates,   \* updates of the page and the content, together in one event each
    urgent,    \* how many of them were urgent
    outside,   \* how many of them the page outside of the Activity shows
    inside,    \* how many of them its content shows
    toggles,   \* changes of the mode, from visible to hidden and back
    urgentToggles,
    toggled,   \* how many of them are on the screen
    layout,    \* whether the layout effects and refs of the content are on
    passive    \* whether its other effects are on

vars == <<updates, urgent, outside, inside, toggles, urgentToggles, toggled, layout, passive>>

IsHidden(count) == count % 2 = 1

Init ==
    /\ updates = 0 /\ urgent = 0 /\ outside = 0 /\ inside = 0
    /\ toggles = 0 /\ urgentToggles = 0 /\ toggled = 0
    /\ layout = TRUE /\ passive = TRUE

Update(isUrgent) ==
    /\ updates < Limit
    /\ updates' = updates + 1
    /\ urgent' = IF isUrgent THEN urgent + 1 ELSE urgent
    /\ UNCHANGED <<outside, inside, toggles, urgentToggles, toggled, layout, passive>>

Toggle(isUrgent) ==
    /\ toggles < Limit
    /\ toggles' = toggles + 1
    /\ urgentToggles' = IF isUrgent THEN urgentToggles + 1 ELSE urgentToggles
    /\ UNCHANGED <<updates, urgent, outside, inside, toggled, layout, passive>>

(* The effects of a commit, and of the one before it, can run in the same task or later. *)
Commit(newOutside, newInside, newToggled) ==
    /\ newOutside \in 0..updates /\ urgent <= newOutside /\ outside <= newOutside
    /\ newToggled \in 0..toggles /\ urgentToggles <= newToggled /\ toggled <= newToggled
    /\ newInside \in 0..updates /\ inside <= newInside
    /\ ~IsHidden(newToggled) => newInside = newOutside
    /\ outside' = newOutside /\ inside' = newInside /\ toggled' = newToggled
    /\ layout' = ~IsHidden(newToggled)
    /\ passive' \in {passive, ~IsHidden(toggled), ~IsHidden(newToggled)}
    /\ UNCHANGED <<updates, urgent, toggles, urgentToggles>>

(* React renders the hidden content when it has nothing else to do. *)
Prerender(newInside) ==
    /\ IsHidden(toggled)
    /\ newInside \in 0..updates /\ inside <= newInside
    /\ inside' = newInside
    /\ passive' \in {passive, FALSE}
    /\ UNCHANGED <<updates, urgent, outside, toggles, urgentToggles, toggled, layout>>

RunEffects ==
    /\ passive' = ~IsHidden(toggled)
    /\ UNCHANGED <<updates, urgent, outside, inside, toggles, urgentToggles, toggled, layout>>

Next ==
    \/ \E isUrgent \in BOOLEAN : Update(isUrgent) \/ Toggle(isUrgent)
    \/ \E newOutside, newInside, newToggled \in 0..Limit : Commit(newOutside, newInside, newToggled)
    \/ \E newInside \in 0..Limit : Prerender(newInside)
    \/ RunEffects

Settle == Commit(updates, updates, toggles)

Spec == Init /\ [][Next]_vars /\ WF_vars(Settle) /\ WF_vars(RunEffects)
-----------------------------------------------------------------------------
TypeOK ==
    /\ updates \in 0..Limit /\ urgent \in 0..updates
    /\ outside \in 0..updates /\ inside \in 0..updates
    /\ toggles \in 0..Limit /\ urgentToggles \in 0..toggles /\ toggled \in 0..toggles
    /\ layout \in BOOLEAN /\ passive \in BOOLEAN

(* What is on the screen belongs together. *)
NeverTears == ~IsHidden(toggled) => inside = outside

(* No layout effect or ref is on in content that nobody sees. *)
HiddenHasNoLayoutEffects == layout = ~IsHidden(toggled)

NeverForgets == [][inside <= inside' /\ outside <= outside']_vars

Settles ==
    <>[](/\ outside = updates /\ inside = updates /\ toggled = toggles
         /\ layout = ~IsHidden(toggles) /\ passive = layout)
=============================================================================
