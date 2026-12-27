# agent-events

## Start

Install the CLI:

```sh
npm install github:GravionLabs/agent-events#v0.4.2
```

Validate a run file:

```sh
cat r1.jsonl | npx agent-events validate -
```

Fold it into its state:

```sh
npx agent-events state r1.jsonl
```

The [getting-started guide](../../docs/getting-started.md) shows how to write a run and where run files live.
