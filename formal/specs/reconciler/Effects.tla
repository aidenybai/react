------------------------------ MODULE Effects ------------------------------
(***************************************************************************)
(* The effects of a component, each a set with the dependency of the       *)
(* effect that is set up, or without any.  Layout effects change with the  *)
(* screen.  Passive effects may come later, but before the next commit.    *)
(***************************************************************************)
EXTENDS Naturals, FiniteSets

CONSTANTS Dep, FirstDep

VARIABLES
    asked,   \* the contents that updates asked for so far
    screen,  \* the dependency that shows, {} without the component
    layout,  \* the layout effect that is set up
    passive  \* the passive effect that is set up

vars == <<asked, screen, layout, passive>>

Contents == {{}} \cup {{dep} : dep \in Dep}

Init ==
    /\ asked = {{FirstDep}}
    /\ screen = {FirstDep}
    /\ layout = {FirstDep}
    /\ passive = {FirstDep}

(* Shows something that was asked for, or runs passive effects, or both. *)
Work ==
    /\ screen' \in asked'
    /\ layout' = screen'
    /\ \/ passive' = layout'
       \/ passive' = layout
       \/ passive' = passive /\ (screen' # screen => passive = layout)

Ask(contents) == asked' = asked \cup {contents} /\ Work

Next == (\E contents \in Contents : Ask(contents)) \/ (UNCHANGED asked /\ Work)

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ asked \in SUBSET Contents
    /\ {screen, layout, passive} \subseteq asked

(* "useLayoutEffect fires before the browser repaints the screen." *)
LayoutIsInStep == layout = screen

(* The cleanup of the old effect runs before the setup of the new one. *)
NeverTwoOfAKind == \A effects \in {layout, passive} : \A a, b \in effects : a = b

(* Passive effects see every commit whose dependency they follow, or a later one. *)
NeverTwoBehind == [][layout' # layout => passive' \in {layout, layout'}]_vars
=============================================================================
