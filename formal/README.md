# Formal checks of React

This package proves properties of React in TLA+ and checks the real source of React against them, with [tla-ts](https://github.com/aidenybai/tla-ts). [COVERAGE.md](COVERAGE.md) lists what each module has, the bugs found, and the gaps in tla-ts.

```sh
cd formal && npm ci --ignore-scripts
eval "$(scripts/setup.sh)"      # the OCaml tlapm and the Java TLC, on x86-64 Linux
node src/source.ts              # after each change of React's source
node src/run.ts                 # prove, model and code. Needs Node 26.15.1
```

## The source

`src/source.ts` writes one build of React for each entry of [src/targets.ts](src/targets.ts) to `.source/<target>`. It picks the same forks as `scripts/rollup/forks.js`. It removes the types, makes imports relative and sets the build constants, and changes nothing else, but for names that `expose` exports as well. Files in [host](host) replace what tla-ts can't load. They are the boundary of the checks.

## The kinds of check

| File               | What it is                                                      | Covers                       |
| ------------------ | --------------------------------------------------------------- | ---------------------------- |
| `Rebase.tla`       | What React does, as a TLA+ spec                                 |                              |
| `RebaseProofs.tla` | Proofs that the spec keeps its invariants                       | Every value of the constants |
| `Rebase.cfg`       | A finite instance of the spec                                   | Every state of that instance |
| `Rebase.tla.ts`    | The real source, in every order of its tasks, timers and events | Every state of that program  |

`@refines ./Rebase.tla` in `Rebase.tla.ts` joins them: each step of the real source is a step of the spec, so what is proved for the spec holds for the source, within the bounds of `Rebase.tla.ts`. A module without state has laws instead: exported functions with parameters that call `check` of [src/World.ts](src/World.ts).

## The event loop

[`world`](src/World.ts) replaces the clock, `setTimeout`, `setImmediate`, `queueMicrotask` and `reportError`. Nothing runs on its own. Import it before React.

- `world.event(run)` runs a handler of an event, then the microtasks.
- `world.runTask(index, reads)` runs a macrotask, then the microtasks. With `reads`, React yields after that many reads of the clock, at most `world.yields` times.
- `world.runTimer()` moves the clock to the next timer. `world.advance(ms)` lets time pass.
- Promises aren't replaced. Their jobs run at the end of an action.

[`src/client.ts`](src/client.ts) has `createRoot`, `flushSync` and `show` for the reconciler on a host of plain objects.

[`src/reconciler.ts`](src/reconciler.ts) is the same on a host that acts like a browser, with priorities of events, microtasks, images that hold back a commit, and pages of the server. `reconciler-dev.ts` and `reconciler-experimental.ts` load the other builds. `reconciler-hydration.ts` starts from a page of the server. `reconciler-gestures.ts` has the experimental npm packages, for repros.

## Commands

```sh
node src/run.ts code Rebase         # one mode, and files whose path has "Rebase"
node src/run.ts code --part=2/3     # the second third of the checks, for CI
node src/run.ts mutants             # break the source and expect a failure
node src/run.ts reference           # compare with the OCaml tlapm and the Java TLC
node src/coverage.ts                # write COVERAGE.md
```

`FORMAL_JOBS` sets how many run at once. Lines at the top of a `*.tla.ts` set the rest: `// @heap 8000` (megabytes), `// @timeout 1800` (seconds), `// @flags -checkDeadlock`, and

```ts
// @mutant react-reconciler/src/ReactFiberLane.js :: <text> => <replacement>
```

for a bug that the check must notice. The text occurs once in the prepared source.

## Rules

- State what React promises, from react.dev, its types, comments and tests. Don't state what the code happens to do.
- Never weaken a property, narrow a type or add a constraint to make a run pass. A property that fails is a bug in React, in the spec or in tla-ts. Find out which.
- Every `*.tla.ts` has a mutant that it catches. A check that can't fail doesn't count.
- A proof has no `OMITTED`, and no `ASSUME` or `AXIOM` beyond the types of the constants. It counts when `reference` passes too.
- A spec without a `*.tla.ts` that refines it proves nothing about React. Say so in `notShown`.
- `@eventually` holds for good once it is true in the first state, so a run that starts idle needs `@eventuallyAlways` or `@leadsTo`. The runner rejects the rest.
- Add `@fair` only to what a browser guarantees: that a task, a timer and a microtask run in the end.
- An async step writes a variable of its own module, or tla-ts can leave it out without a word: see [repros/gaps/devtools-async-step.tla.ts](repros/gaps/devtools-async-step.tla.ts).
- A bug counts when a file in `repros/bugs` shows it with plain `node`, the published packages and the public API. It exits with 1 while the bug is there, and needs only what `package.json` pins, no network. Dead code, or an internal function called with arguments that React never passes, isn't a bug.
- Surprising behaviour that no doc, type or test rules out goes to `repros/undecided`.
- `notes.json` in each area says in one line what is shown for a module, and what isn't.
