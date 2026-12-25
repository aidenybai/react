------------------------------ MODULE ReadOnly ------------------------------
(***************************************************************************)
(* An object that nobody should change. `makeReadOnly` puts an accessor in *)
(* the place of each property, which reports a write at once. A property   *)
(* that is deleted, replaced or added is reported by the next call.        *)
(***************************************************************************)
CONSTANTS Key, Value, None

ASSUME NoneIsNoValue == None \notin Value

VARIABLES
    value,     \* the value that a reader gets, or None
    accessor,  \* the properties with an accessor of `makeReadOnly`
    known,     \* the properties at the last call
    isKnown,   \* whether there was a call
    touched,   \* the properties deleted or added since the last call
    told       \* what the last step reported

vars == <<value, accessor, known, isKnown, touched, told>>

Report == {"mutate", "delete", "change", "add"} \X Key

Init ==
    /\ value \in [Key -> Value \cup {None}]
    /\ accessor = {}
    /\ known = {}
    /\ isKnown = FALSE
    /\ touched = {}
    /\ told = {}

Write(k, v) ==
    /\ value[k] # None
    /\ value' = [value EXCEPT ![k] = v]
    /\ told' = {r \in Report : r = <<"mutate", k>> /\ k \in accessor}
    /\ UNCHANGED <<accessor, known, isKnown, touched>>

Delete(k) ==
    /\ value[k] # None
    /\ value' = [value EXCEPT ![k] = None]
    /\ accessor' = accessor \ {k}
    /\ touched' = touched \cup {k}
    /\ told' = {}
    /\ UNCHANGED <<known, isKnown>>

Add(k, v) ==
    /\ value[k] = None
    /\ value' = [value EXCEPT ![k] = v]
    /\ touched' = touched \cup {k}
    /\ told' = {}
    /\ UNCHANGED <<accessor, known, isKnown>>

Present == {k \in Key : value[k] # None}

MakeReadOnly ==
    /\ told' = {r \in Report :
         \/ r[1] = "delete" /\ r[2] \in known \ Present
         \/ r[1] = "change" /\ r[2] \in (known \cap Present) \ accessor
         \/ r[1] = "add" /\ isKnown /\ r[2] \in Present \ known}
    /\ accessor' = Present
    /\ known' = Present
    /\ isKnown' = TRUE
    /\ touched' = {}
    /\ UNCHANGED value

Next ==
    \/ \E k \in Key, v \in Value : Write(k, v) \/ Add(k, v)
    \/ \E k \in Key : Delete(k)
    \/ MakeReadOnly

Spec == Init /\ [][Next]_vars
-----------------------------------------------------------------------------
TypeOK ==
    /\ value \in [Key -> Value \cup {None}]
    /\ accessor \subseteq Key
    /\ known \subseteq Key
    /\ isKnown \in BOOLEAN
    /\ touched \subseteq Key
    /\ told \subseteq Report

(* A property that nobody deleted or added has its accessor, so its next write is reported. *)
UntouchedIsWatched ==
    isKnown => \A k \in Key \ touched :
        /\ k \in known <=> value[k] # None
        /\ k \in known <=> k \in accessor

(* The accessor is gone from each property that the next call has to report. *)
AccessorIsKnown == accessor \subseteq known \cap Present

(* A call reports only what someone did. *)
ReportsTouched == MakeReadOnly => \A r \in told' : r[2] \in touched

NoFalseReport == [][ReportsTouched]_vars
=============================================================================
