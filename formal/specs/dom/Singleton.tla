----------------------------- MODULE Singleton ------------------------------
(***************************************************************************)
(* A root on the whole document.  React can't make another <html> or       *)
(* <body>, so it puts the props on the ones that are there, and takes      *)
(* them away with the component.  What a script put there stays.           *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Count,  \* how many classes there are, 0 is none
    Limit   \* how many steps there are

VARIABLES
    isMounted,
    class,      \* that of the component
    shown,      \* that of the <body> in the document
    isForeign,  \* whether a script has put an attribute of its own there
    hasWidget,  \* whether a script has put a stylesheet into the <head>
    steps

vars == <<isMounted, class, shown, isForeign, hasWidget, steps>>

Classes == 0..Count

Init ==
    /\ isMounted = FALSE
    /\ class = 0
    /\ shown = 0
    /\ isForeign = FALSE
    /\ hasWidget = FALSE
    /\ steps = 0

Step == steps < Limit /\ steps' = steps + 1

(* A mount takes the element with nothing on it. *)
Mount(next) ==
    /\ Step
    /\ ~isMounted
    /\ isMounted' = TRUE
    /\ class' = next
    /\ shown' = next
    /\ isForeign' = FALSE
    /\ UNCHANGED hasWidget

Render(next) ==
    /\ Step
    /\ isMounted
    /\ class' = next
    /\ shown' = next
    /\ UNCHANGED <<isMounted, isForeign, hasWidget>>

Unmount ==
    /\ Step
    /\ isMounted
    /\ isMounted' = FALSE
    /\ class' = 0
    /\ shown' = 0
    /\ UNCHANGED <<isForeign, hasWidget>>

Script ==
    /\ Step
    /\ isForeign' = TRUE
    /\ hasWidget' = TRUE
    /\ UNCHANGED <<isMounted, class, shown>>

Next ==
    \/ \E next \in Classes : Mount(next) \/ Render(next)
    \/ Unmount
    \/ Script

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ isMounted \in BOOLEAN
    /\ class \in Classes
    /\ shown \in Classes
    /\ isForeign \in BOOLEAN
    /\ hasWidget \in BOOLEAN
    /\ steps \in 0..Limit

ShowsClass == shown = class

NothingAfterUnmount == ~isMounted => shown = 0

KeepsTheWidget == [][hasWidget => hasWidget']_vars

(* Only a mount takes away what a script did. *)
KeepsForeign == [][isForeign /\ ~isForeign' => ~isMounted /\ isMounted']_vars
=============================================================================
