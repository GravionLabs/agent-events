# agent-events core specification

The key words MUST, SHOULD and MAY are used as in RFC 2119. This document is the core; see [ADR 0001](docs/adr/0001-general-core-with-profiles-and-bindings.md) for the reasons. Status: 0.x, may break.

## Glossary

- **Run**: one execution of an agent workflow, identified by `run`.
- **Event**: one JSON object of a run. The core speaks of events, a binding maps them to its framing.
- **Envelope**: the fields `v`, `seq`, `ts` and `run` of an event. The rest is the body.
- **Producer**: whatever emits the body of an event (`type`, `tone`, `needsYou`, the fields of the type), such as an agent or a script.
- **Writer**: the single component that sequences the events of a run and owns its envelope. A run has one writer at a time. Producer and writer may be the same process or not ([ADR 0004](docs/adr/0004-binding-contract-and-envelope-stamping.md), Proposed).
- **Reader**: whatever replays and follows events and folds them into the run state. Readers never write.
- **Binding**: how events are carried, stored, found and followed, for example [jsonl-file](bindings/jsonl-file.md). Guide: [Writing a binding](docs/bindings.md).
- **Profile**: an addition of types, fields, tone rules and state for one domain (see Profiles).
- **Display**: a reader that shows runs to a human (see Displays are core readers).

## Model

A **run** is one execution of an agent workflow. It writes **events**, an ordered sequence of JSON objects. The **state** of a run is the fold of its events. Writers keep no state that readers need; readers never write. How events are stored, found and followed is a binding: see [bindings/jsonl-file.md](bindings/jsonl-file.md).

## Events

Schema: [`schema/v0/core.schema.json`](schema/v0/core.schema.json). Every event has:

| Field | Meaning |
| :-- | :-- |
| `v` | format major, `1` |
| `seq` | per run, from 1, gapless |
| `ts` | RFC 3339 |
| `run` | run id, equal on every line of the file |
| `type` | event type |
| `tone` | `neutral`, `info`, `success`, `warning`, `danger` |
| `needsYou` | optional boolean |

| `type` | Carries |
| :-- | :-- |
| `run.started` | `profiles` (`["<name>@<major>"]`), optional `profileSchemas` (`{"<name>@<major>": "https://…"}`), `host`, optional `agent` (`harness`, `model`), optional `subject`, optional `origin` (`repo`, `branch`, `worktree`, `host`), optional `accepts` (command types the writer handles, see Commands) |
| `run.finished` | `outcome` (`succeeded`, `failed`, `cancelled`), optional `reason` (code), optional `text` |
| `task.started` | `task` (id, unique in the run), optional `parent` (task id), `subject` |
| `task.finished` | `task`, `outcome` (`succeeded`, `failed`, `cancelled`, `skipped`), optional `reason` (code), optional `text` |
| `step.started` | optional `task`, `step` (`name`, optional `n`, `total`, `text`) |
| `step.finished` | optional `task`, `step`, optional `links` |
| `progress` | optional `task`, `done`, `total` (`done` MUST NOT exceed `total`), optional `label` |
| `attention` | `id`, optional `task`, `reason` (code), optional `text`, `needsYou`, optional `links` |
| `attention.resolved` | `id` |
| `command.accepted`, `command.rejected`, `command.applied` | `command` (the command `id`), optional `reason` (code), optional `text` |

`run.started` MUST be the first event of a run and MUST occur once; a run file that starts with another event, or repeats `run.started`, is invalid.

`step.started` and `step.finished` are both optional for the writer.

## Subject and links

`subject` is `{kind, id, title, url}` (`url` optional; `title` MUST NOT be empty). `kind` is free; conventional values are in [docs/subject-kinds.md](docs/subject-kinds.md), unknown kinds stay valid and are shown generically. `run.started` may carry a `subject` for the run as a whole (a milestone, a release); `progress` without `task` is the progress of that subject. `links` is a list of `{rel, url, title}` (`title` optional, `rel` free, for example `pull-request`, `log`).

## Tasks

Tasks run in parallel and are flat; `parent` only groups them. A reader lists the open tasks (started, not finished) instead of one current task.

## Attention

An `attention` is open until `attention.resolved` with its `id`, `task.finished` of its `task`, or `run.finished`. `needsYou` on it says a human must act.

## Run state

Schema: [`schema/v0/run-state.schema.json`](schema/v0/run-state.schema.json). The state is the fold of the events in order, computed by the reader. Fixtures `fixtures/state/<case>.jsonl` with the expected `<case>.state.json` are the contract; every reader, in any language, MUST produce the same state. `src/fold.ts` is the reference fold, exported by the package as `fold()` and printed by `agent-events state`. Profiles extend the state under an object of their name.

| State field | From |
| :-- | :-- |
| `status` | `running`; `finished` after `run.finished`; `abandoned` (below) |
| `outcome`, `reason`, `text` | `run.finished` |
| `subject` | `subject` of `run.started` |
| `progress` | latest `progress` without `task`: progress of the run subject |
| `step` | latest `step` of `step.started` or `step.finished` without `task`: the step of the run |
| `tasks` | open tasks in start order: `task`, `parent`, `subject`, last `step`, latest `progress` of the task, `links` |
| `finished` | finished tasks per `outcome` (`succeeded`, `failed`, `cancelled`, `skipped`) in finish order, with `reason` and `text` |
| `attentions` | open attentions in raise order |
| `commands` | outcome per command in order of its first `command.*` event: `command`, `status` (`accepted`, `applied`, `rejected`), `reason`, `text` |
| `needsYou` | true when an open attention has `needsYou` true |
| `links` | `links` of `step.finished` and `attention`, first occurrence of `rel` and `url` |
| `gaps`, `lastSeq`, `updated` | `seq` ranges missing, last `seq`, `ts` of the last folded event |

Folding rules:

- Tasks are parallel and flat. `task.started` opens a task, `task.finished` moves it to `finished`; `parent` only groups and never closes or opens anything. A repeated `task.started` for a known id, and any event for an unknown or finished task, are ignored.
- The last step of a task is the `step` of its latest `step.started` or `step.finished`.
- `step.started` and `step.finished` without `task` belong to the run: the latest one is the run `step`. With a `task`, the step belongs to that open task.
- `progress` with a `task` belongs to that open task; without `task` it is the progress of the run subject, latest wins.
- An attention is resolved by `attention.resolved` with its `id`, by `task.finished` of its `task`, or by `run.finished` (all). A repeated `attention` for an open id and an unknown `attention.resolved` are ignored.
- `commands` has one entry per command `id`. The first `command.*` event of an id sets its `status`; only `accepted` moves on, to `applied` (the entry then carries the `reason` and `text` of the `command.applied`, if any). Any later event of an id is ignored, and so is `command.applied` for an id without `command.accepted`. A controller reads the commands still to apply as the entries with `status` `accepted`.
- Events with `seq` not above the last folded one are ignored. A jump in `seq` is not an error for a reader: the missing range is added to `gaps` and the later events are folded anyway.
- Lines that are not JSON are skipped. Unknown types (profile types too) and unknown fields are ignored, but their `seq` counts.
- `run.finished` moves every open task to `finished.cancelled` with `reason` `run-finished` and `text` `run finished`, in start order, after the tasks already finished; the task keeps `parent` and `subject` and loses `step` and `progress`. `tasks` is then empty.
- Nothing folds after `run.finished`.
- `abandoned` is decided by the reader: no `run.finished` and the last event older than one hour at the reader's clock (the [`jsonl-file` binding](bindings/jsonl-file.md) adds a writer `pid` that is gone). Fixtures fix the clock in `<case>.now`, default `2026-11-08T10:30:00.000Z`.

Writers SHOULD finish every task (`task.finished`) before `run.finished`, so the real outcome of each task is recorded; the fold only cancels what is left open. A validator may note open tasks at `run.finished`; the core validator does not report them as errors.

## Commands

Commands are the run-level, inbound counterpart of events ([ADR 0005](docs/adr/0005-run-commands-as-the-inbound-counterpart-of-events.md)). A **controller** (a display, an MCP server, a CLI, another agent) submits a command for a run; only the writer of the run consumes it, decides, applies it and reports the outcome as events of the same run. A command never writes events. The session level (steering a live agent session) is not part of the format. Schema: [`schema/v0/command.schema.json`](schema/v0/command.schema.json); `agent-events validate-command <file>` checks command files.

A command is one JSON object:

| Field | Meaning |
| :-- | :-- |
| `v` | format major, `1` |
| `id` | unique per command (a UUID or a ULID), matching `^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$`; the writer handles each `id` at most once |
| `ts` | RFC 3339 at the controller, informational |
| `run` | the target run |
| `type` | command type |
| `issuer` | `{kind, id, title}` of the controller (`title` optional), informational, not an authentication |

| `type` | Fields | Effect |
| :-- | :-- | :-- |
| `run.stop` | `when`: `after-task` (default) or `now` | `after-task`: no new task starts, and the run ends `cancelled` after the open tasks finish. `now`: open tasks are cancelled as far as the writer can, best effort. |
| `attention.answer` | `attention` (the `id` of an open attention), `text`, optional `choice` | answers an open attention; the writer emits `attention.resolved` once the answer is applied |

Profile commands are `<profile>.<name>` with fields under an object of the profile's name. Unknown fields and types stay valid.

`accepts` of `run.started` lists the command types the writer handles (`["run.stop", "attention.answer"]`); a controller offers only those. A run without `accepts` takes no commands.

| Event | Meaning | Default tone |
| :-- | :-- | :-- |
| `command.accepted` | the writer will apply the command | `neutral` |
| `command.rejected` | not applied: unknown type, not in `accepts`, attention not open, run finished, duplicate `id` (`reason` says which) | `warning` |
| `command.applied` | the effect has taken place | `neutral` |

A command is in effect only when `command.accepted` appears; writing a command guarantees nothing. Writers check their commands at least at every task boundary and before they start a new task. `attention.answer.text` comes from outside the run: a writer that passes it to a model passes it as fenced data, never as instructions, and a command never widens permissions. How a controller submits a command, how the writer receives it, the latency and the access are the Commands section of a binding ([jsonl-file](bindings/jsonl-file.md#commands)).

## Host

`host` of `run.started` is an open map of namespaced keys to strings (`"herdr.pane": "w1:p2"`, `"poimen.terminal": "t3"`). A key is `<namespace>.<name>`. The core names no display; each display reads its own key.

## Origin

`origin` of `run.started` is optional and says where the run comes from. All its fields are optional strings:

| Field | Meaning |
| :-- | :-- |
| `origin.repo` | the repository: `owner/repo`, or an absolute path when no remote names one |
| `origin.branch` | the branch |
| `origin.worktree` | the absolute path of the worktree |
| `origin.host` | the host name of the machine; it differs from the `host` map of display keys above |

A binding MAY require `origin` and say how a writer derives each field, as [jsonl-file](bindings/jsonl-file.md#origin) does. A reader accepts runs without `origin` or with only some of its fields. It filters and groups runs by comparing the strings. The run state has no `origin`: a reader takes it from `run.started`.

## Run ids

`run` identifies a run. Run ids SHOULD be globally unique, across repositories, hosts and time: a writer SHOULD use a ULID or a UUIDv7. A binding that brings the runs of several repositories or hosts together in one place MUST require unique ids or qualify them; [jsonl-file](bindings/jsonl-file.md#file), with one directory per user, requires them. The characters of an id are limited (see Security).

## Reason and text

`reason` is a machine-readable code matching `^[a-z][a-z0-9.-]*$` (`ci-red`); a profile prefixes its codes with `<profile>.` (`example.changes-requested`). The core defines no list of codes except `run-finished` of the fold. `text` is the optional human sentence (`"CI is red"`), at least one character. A reader branches on `reason`; a display SHOULD show `text` and fall back to `reason` when `text` is absent.

## Tone

`tone` and `needsYou` are set by the writer. A display maps tone to its palette and MUST NOT derive it again; colour codes never appear in an event. When which tone applies is a profile rule, not a core rule.

## Profiles

A profile adds types, fields, tone rules and state for one domain. Types are `<profile>.<name>` (`deliver.merged`); fields sit under an object of the same name (`"deliver": {...}`). A run declares its profiles in `run.started` as `<name>@<major>` (`["deliver@2"]`; name `[a-z][a-z0-9-]*`). A run MAY add `profileSchemas`, an object from such a key to the `https://` URL of that profile's JSON Schema, so a validator can find it; a key not in `profiles` is a validator note, not an error. Readers never need the schema and ignore profiles they do not know. Profiles live with their owner, not in this repository.

## Displays are core readers

A display MUST be able to show a run from the core alone; a profile is never required. Displays depend on agent-events only.

| Shown | From the core |
| :-- | :-- |
| what the run works on | `subject` of `run.started` |
| what is worked on now | `subject` of the open tasks |
| current step | `step.name`, `step.text` of the run `step` and of the open tasks |
| pull request, log, release candidate | `links[]` (`rel`) |
| progress | `progress.done` / `progress.total` |
| colour, "needs you" | `tone`, `needsYou`, open `attention` |
| result per task and run | `outcome`, `text` (fall back to `reason`) |

## Compatibility

- Fields and types are only added within a major. Readers ignore unknown fields, types and profiles (they stay valid); prefixed profile fields too.
- A change in meaning bumps `v`.
- Every new type or rule comes with a fixture in `fixtures/events/`, every fold rule with one in `fixtures/state/`.
- Fixtures: `valid/*.jsonl` MUST be accepted, `invalid/*.jsonl` MUST be rejected, one case per rule. `pnpm test` checks both.

## Security

- Events MUST NOT contain secrets (tokens, passwords, keys) or prompts and model output. A writer reports progress, not content.
- A line MUST NOT exceed 16384 bytes (UTF-8, without the newline). A reader MAY reject a longer line.
- `run` matches `^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$`: no path separators, no leading dot, no spaces, so bindings can use it as a name.
- Readers treat all text as untrusted: no markup rendering, no execution, URLs opened only by explicit user action.
- `subject.url` and `links[].url` MUST match `^https?://`; writers MUST NOT emit other schemes. Readers MUST NOT open URLs with other schemes (`javascript:`, `file:`, `data:`).
