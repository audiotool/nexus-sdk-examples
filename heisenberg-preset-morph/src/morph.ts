import type { SyncedDocument } from "@audiotool/nexus";
import type { NexusPreset } from "@audiotool/nexus/api";
import type {
  ArrayField,
  FieldMutability,
  NexusEntity,
  NexusField,
  NexusObject,
  ParameterField,
  ParameterValue,
  SafeTransactionBuilder,
} from "@audiotool/nexus/document";
import { Ticks } from "@audiotool/nexus/utils";

/** The morph runs from the start of the timeline over this many ticks. */
const MORPH_TICKS = Ticks.Bars(2);

// automation event interpolation modes, see the AutomationEvent proto
const INTERPOLATION_STEPPED = 1;
const INTERPOLATION_SLOPED = 2;

/** A parameter that differs between the two presets and got automated. */
export type MorphedParameter = {
  name: string;
  from: string;
  to: string;
};

/**
 * Insert a Heisenberg with preset `from` applied, and automate every
 * automatable parameter that differs in preset `to` so it moves from its value
 * in `from` to its value in `to` over the first 2 bars.
 *
 * Static parameters stay at their value in `from`.
 */
export const insertMorphingHeisenberg = async (
  nexus: SyncedDocument,
  from: NexusPreset,
  to: NexusPreset
): Promise<MorphedParameter[]> => {
  for (const preset of [from, to]) {
    if (preset.entityType !== "heisenberg") {
      throw new Error(
        `"${preset.meta.displayName}" is a ${preset.entityType} preset, not a Heisenberg preset`
      );
    }
  }

  return await nexus.modify((t) => {
    // apply preset 2 first to read its values, then overwrite it with preset 1
    const heisenberg = t.createDeviceFromPreset(to as NexusPreset<"heisenberg">);
    const targetValues = new Map(
      collectParameters(heisenberg).map((field) => [
        locationKey(field),
        field.value,
      ])
    );
    t.applyPresetTo(heisenberg, from);

    const morphed: MorphedParameter[] = [];
    let trackOrder = nextTrackOrder(t);
    for (const field of collectParameters(heisenberg)) {
      const target = targetValues.get(locationKey(field));
      // checking `automatable` narrows field to an "automatable" ParameterField
      if (
        !field.automatable ||
        target === undefined ||
        target === field.value
      ) {
        continue;
      }
      automateRamp(t, field, field.value, target, trackOrder++);
      morphed.push({
        name: field.name,
        from: field.label,
        to: formatWithUnit(field, target),
      });
    }

    connectToFreeMixerChannel(t, heisenberg);
    return morphed;
  });
};

/** Add an automation track for the parameter with a region that ramps from `from` to `to`. */
const automateRamp = (
  t: SafeTransactionBuilder,
  field: ParameterField<ParameterValue, FieldMutability, "automatable">,
  from: ParameterValue,
  to: ParameterValue,
  orderAmongTracks: number
) => {
  // the device is new, so none of its parameters has an automation track yet
  const track = t.create("automationTrack", {
    automatedParameter: field.location,
    isEnabled: true,
    orderAmongTracks,
  });
  const collection = t.create("automationCollection", {});
  t.create("automationRegion", {
    track: track.location,
    collection: collection.location,
    region: {
      positionTicks: 0,
      durationTicks: MORPH_TICKS,
      loopDurationTicks: MORPH_TICKS,
    },
  });

  // switches and selectors jump to the new value at the end instead of
  // sweeping through the values in between
  const interpolation =
    field.kind === "continuous" || field.kind === "integer"
      ? INTERPOLATION_SLOPED
      : INTERPOLATION_STEPPED;

  // automation event values are lane heights in [0, 1], not field values
  for (const [positionTicks, value] of [
    [0, from],
    [MORPH_TICKS, to],
  ] as const) {
    t.create("automationEvent", {
      collection: collection.location,
      positionTicks,
      value: field.spec.toAutomationLane(value),
      interpolation,
    });
  }
};

/** All parameters of an entity, including those nested in objects and arrays. */
const collectParameters = (field: NexusField): ParameterField[] => {
  if ("spec" in field) {
    return [field as ParameterField];
  }
  if ("array" in field) {
    return (field as ArrayField).array.flatMap(collectParameters);
  }
  if ("fields" in field) {
    return Object.values((field as NexusObject).fields).flatMap(
      collectParameters
    );
  }
  return [];
};

/** Order that puts a new track below all existing tracks of the timeline. */
const nextTrackOrder = (t: SafeTransactionBuilder) =>
  Math.max(
    -1,
    ...t.entities
      .ofTypes("audioTrack", "patternTrack", "noteTrack", "automationTrack")
      .get()
      .map((track) => track.fields.orderAmongTracks.value)
  ) + 1;

/** Identifies a field within its entity, independent of the entity's id. */
const locationKey = (field: NexusField) =>
  field.location.fieldIndex.join("/");

const formatWithUnit = (field: ParameterField, value: ParameterValue) => {
  const text = field.spec.toText(value);
  return field.unit === "" ? text : `${text} ${field.unit}`;
};

/** Cable the device's audio output to a mixer channel nothing else is plugged into. */
const connectToFreeMixerChannel = (
  t: SafeTransactionBuilder,
  device: NexusEntity<"heisenberg">
) => {
  const channel =
    t.entities
      .ofTypes("mixerChannel")
      .get()
      .find(
        (channel) =>
          t.entities.pointingTo.locations(channel.fields.audioInput.location)
            .get().length === 0
      ) ??
    t.create("mixerChannel", {
      displayParameters: {
        orderAmongStrips:
          Math.max(
            0,
            ...t.entities
              .ofTypes("mixerChannel")
              .get()
              .map(
                (channel) =>
                  channel.fields.displayParameters.fields.orderAmongStrips.value
              )
          ) + 1,
      },
    });

  t.create("desktopAudioCable", {
    fromSocket: device.fields.audioOutput.location,
    toSocket: channel.fields.audioInput.location,
  });
};
