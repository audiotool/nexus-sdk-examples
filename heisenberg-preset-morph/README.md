# Heisenberg Preset Morph

Paste two Heisenberg preset IDs and a project URL. The app inserts a Heisenberg
with preset 1 and automates every parameter that differs in preset 2, so the
synth morphs from preset 1 to preset 2 over the first 2 bars of the timeline.

To get a preset ID, right-click a preset in the studio's preset browser and
select "Copy Preset ID".

It shows how to:

- fetch presets with `at.presets.get` and apply them with
  `t.createDeviceFromPreset` / `t.applyPresetTo`
- list an entity's automatable parameters with
  `t.entities.withIds(id).fields().automatable()`; static parameters stay at
  their value in preset 1
- create an `automationTrack` with a region and events for a parameter, using
  `field.spec.toAutomationValue` for event values and
  `field.automationInterpolation` for their interpolation

All the SDK logic lives in [`src/morph.ts`](./src/morph.ts).

> **Requires the `ParameterField` API**, which isn't in a published
> `@audiotool/nexus` release yet
> ([nexus-sdk#58](https://github.com/audiotool/nexus-sdk/pull/58)). Until it
> is, build the SDK from that branch and link it:
>
> ```
> cd nexus-sdk && npm ci && npm run build && npm link
> cd heisenberg-preset-morph && npm install && npm link @audiotool/nexus
> ```

## Getting Started

```
npm install
npm run dev
```

Then open http://127.0.0.1:5173/ and log in.
