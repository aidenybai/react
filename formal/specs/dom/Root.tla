------------------------------- MODULE Root ---------------------------------
(***************************************************************************)
(* One container over time.  A root shows the newest render when its work  *)
(* is done, at once with `flushSync`, and nothing after `unmount`.  Then   *)
(* the container can have a new root.                                      *)
(***************************************************************************)
EXTENDS Naturals

CONSTANTS
    Count,  \* how many contents there are, 0 is none
    Limit   \* how many calls there are

VARIABLES
    isMounted,
    wanted,  \* the content of the last call
    shown,   \* the content of the container
    calls

vars == <<isMounted, wanted, shown, calls>>

Contents == 1..Count

Init == isMounted = TRUE /\ wanted = 0 /\ shown = 0 /\ calls = 0

Call == calls < Limit /\ calls' = calls + 1

Render(content) ==
    /\ Call
    /\ isMounted
    /\ wanted' = content
    /\ UNCHANGED <<isMounted, shown>>

RenderNow(content) ==
    /\ Call
    /\ isMounted
    /\ wanted' = content
    /\ shown' = content
    /\ UNCHANGED isMounted

Unmount ==
    /\ Call
    /\ isMounted
    /\ isMounted' = FALSE
    /\ wanted' = 0
    /\ shown' = 0

Create ==
    /\ Call
    /\ ~isMounted
    /\ isMounted' = TRUE
    /\ UNCHANGED <<wanted, shown>>

Work ==
    /\ shown # wanted
    /\ shown' = wanted
    /\ UNCHANGED <<isMounted, wanted, calls>>

Next ==
    \/ \E content \in Contents : Render(content) \/ RenderNow(content)
    \/ Unmount
    \/ Create
    \/ Work

Spec == Init /\ [][Next]_vars /\ WF_vars(Work)
-----------------------------------------------------------------------------
TypeOK ==
    /\ isMounted \in BOOLEAN
    /\ wanted \in 0..Count
    /\ shown \in 0..Count
    /\ calls \in 0..Limit

EmptyAfterUnmount == ~isMounted => shown = 0 /\ wanted = 0

ShowsTheNewest == <>[](shown = wanted)
=============================================================================
