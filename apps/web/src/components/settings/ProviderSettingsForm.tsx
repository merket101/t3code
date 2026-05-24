"use client";

import { useMemo, type ReactNode } from "react";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { PlusIcon, Trash2Icon } from "lucide-react";
import type {
  ProviderBaseUrlPreset,
  ProviderSettingsFormAnnotation,
  ProviderSettingsFormControl,
  ProviderSettingsFormSchemaAnnotation,
} from "@t3tools/contracts";

import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { DraftInput } from "../ui/draft-input";
import { Input } from "../ui/input";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { Switch } from "../ui/switch";
import { Textarea } from "../ui/textarea";
import type { ProviderClientDefinition } from "./providerDriverMeta";

export interface ProviderSettingsFieldModel {
  readonly key: string;
  readonly control: ProviderSettingsFormControl;
  readonly label: string;
  readonly description?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly clearWhenEmpty: "omit" | "persist";
  readonly defaultBooleanValue?: boolean | undefined;
  readonly presetsKey?: string | undefined;
}

function titleizeFieldKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/^./, (char) => char.toUpperCase());
}

function readFieldAnnotations(
  fieldSchema: ProviderClientDefinition["settingsSchema"]["fields"][string],
) {
  return Schema.resolveAnnotationsKey(fieldSchema) ?? Schema.resolveAnnotations(fieldSchema);
}

function readFieldAnnotationString(
  fieldSchema: ProviderClientDefinition["settingsSchema"]["fields"][string],
  key: "title" | "description",
): string | undefined {
  const annotations = readFieldAnnotations(fieldSchema);
  const value = annotations?.[key];
  return typeof value === "string" ? value : undefined;
}

function readProviderSettingsFormAnnotation(
  fieldSchema: ProviderClientDefinition["settingsSchema"]["fields"][string],
): ProviderSettingsFormAnnotation {
  const annotation = readFieldAnnotations(fieldSchema)?.providerSettingsForm;
  return annotation ?? {};
}

function readProviderSettingsFormSchemaAnnotation(
  definition: ProviderClientDefinition,
): ProviderSettingsFormSchemaAnnotation {
  return Schema.resolveAnnotations(definition.settingsSchema)?.providerSettingsFormSchema ?? {};
}

function readFieldBooleanDefault(
  fieldSchema: ProviderClientDefinition["settingsSchema"]["fields"][string],
): boolean | undefined {
  const decodeDefault = Schema.decodeUnknownOption(fieldSchema as Schema.Decoder<unknown>);
  const decoded = decodeDefault(undefined);
  return Option.isSome(decoded) && typeof decoded.value === "boolean" ? decoded.value : undefined;
}

export function deriveProviderSettingsFields(
  definition: ProviderClientDefinition,
): ReadonlyArray<ProviderSettingsFieldModel> {
  const schemaAnnotation = readProviderSettingsFormSchemaAnnotation(definition);
  const orderedKeys = new Map(
    (schemaAnnotation.order ?? []).map((key, index) => [key, index] as const),
  );
  const orderFallbackOffset = orderedKeys.size;

  return Object.keys(definition.settingsSchema.fields)
    .map((key, index) => ({ key, index }))
    .toSorted((left, right) => {
      return (
        (orderedKeys.get(left.key) ?? orderFallbackOffset + left.index) -
        (orderedKeys.get(right.key) ?? orderFallbackOffset + right.index)
      );
    })
    .flatMap(({ key }) => {
      const fieldSchema = definition.settingsSchema.fields[key]!;
      const formAnnotation = readProviderSettingsFormAnnotation(fieldSchema);
      if (formAnnotation.hidden) return [];

      const annotatedTitle = readFieldAnnotationString(fieldSchema, "title");
      const annotatedDescription = readFieldAnnotationString(fieldSchema, "description");
      return [
        {
          key,
          control: formAnnotation.control ?? "text",
          label: annotatedTitle ?? titleizeFieldKey(key),
          ...(annotatedDescription !== undefined ? { description: annotatedDescription } : {}),
          ...(formAnnotation.placeholder !== undefined
            ? { placeholder: formAnnotation.placeholder }
            : {}),
          clearWhenEmpty: formAnnotation.clearWhenEmpty ?? "omit",
          ...(formAnnotation.presetsKey !== undefined
            ? { presetsKey: formAnnotation.presetsKey }
            : {}),
          ...(formAnnotation.control === "switch"
            ? { defaultBooleanValue: readFieldBooleanDefault(fieldSchema) }
            : {}),
        } satisfies ProviderSettingsFieldModel,
      ];
    });
}

export function readProviderConfigString(config: unknown, key: string): string {
  if (config === null || typeof config !== "object") return "";
  const value = (config as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

export function readProviderConfigBaseUrlPresets(
  config: unknown,
  key: string | undefined,
): ReadonlyArray<ProviderBaseUrlPreset> {
  if (key === undefined || config === null || typeof config !== "object") return [];
  const value = (config as Record<string, unknown>)[key];
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (item === null || typeof item !== "object") return [];
    const record = item as Record<string, unknown>;
    return typeof record.name === "string" && typeof record.url === "string"
      ? [{ name: record.name, url: record.url }]
      : [];
  });
}

export function readProviderConfigBoolean(
  config: unknown,
  key: string,
  defaultValue = false,
): boolean {
  if (config === null || typeof config !== "object") return defaultValue;
  const value = (config as Record<string, unknown>)[key];
  return typeof value === "boolean" ? value : defaultValue;
}

export function nextProviderConfigWithFieldValue(
  config: unknown,
  field: ProviderSettingsFieldModel,
  value: string | boolean,
): Record<string, unknown> | undefined {
  const base: Record<string, unknown> =
    config !== null && typeof config === "object" ? { ...(config as Record<string, unknown>) } : {};

  if (typeof value === "boolean") {
    const emptyBooleanValue = field.defaultBooleanValue ?? false;
    if (field.clearWhenEmpty === "omit" && value === emptyBooleanValue) {
      delete base[field.key];
    } else {
      base[field.key] = value;
    }
    return Object.keys(base).length > 0 ? base : undefined;
  }

  const trimmed = value.trim();
  if (field.clearWhenEmpty === "omit" && trimmed.length === 0) {
    delete base[field.key];
  } else {
    base[field.key] = value;
  }
  return Object.keys(base).length > 0 ? base : undefined;
}

export function nextProviderConfigWithBaseUrlPreset(
  config: unknown,
  field: ProviderSettingsFieldModel,
  preset: ProviderBaseUrlPreset,
): Record<string, unknown> | undefined {
  if (field.presetsKey === undefined) return undefined;
  const base: Record<string, unknown> =
    config !== null && typeof config === "object" ? { ...(config as Record<string, unknown>) } : {};
  const presets = readProviderConfigBaseUrlPresets(config, field.presetsKey);
  const nextPresets = presets.some((existing) => existing.url === preset.url)
    ? presets
    : [...presets, preset];

  base[field.presetsKey] = nextPresets;
  base[field.key] = preset.url;
  return Object.keys(base).length > 0 ? base : undefined;
}

export function nextProviderConfigWithoutBaseUrlPreset(
  config: unknown,
  field: ProviderSettingsFieldModel,
  presetIndex: number,
): Record<string, unknown> | undefined {
  if (field.presetsKey === undefined) return undefined;
  const base: Record<string, unknown> =
    config !== null && typeof config === "object" ? { ...(config as Record<string, unknown>) } : {};
  const presets = readProviderConfigBaseUrlPresets(config, field.presetsKey);
  const nextPresets = presets.filter((_, index) => index !== presetIndex);

  if (nextPresets.length === 0) {
    delete base[field.presetsKey];
  } else {
    base[field.presetsKey] = nextPresets;
  }
  return Object.keys(base).length > 0 ? base : undefined;
}

function suggestBaseUrlPresetName(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === "/" ? "" : parsed.pathname.replace(/\/$/, "");
    return `${parsed.host}${path}`;
  } catch {
    return "Custom endpoint";
  }
}

interface ProviderSettingsFormProps {
  readonly definition: ProviderClientDefinition;
  readonly value: unknown;
  readonly idPrefix: string;
  readonly variant: "card" | "dialog";
  readonly onChange: (nextConfig: Record<string, unknown> | undefined) => void;
}

function FieldFrame(props: {
  readonly variant: ProviderSettingsFormProps["variant"];
  readonly children: ReactNode;
}) {
  if (props.variant === "card") {
    return <div className="border-t border-border/60 px-4 py-3 sm:px-5">{props.children}</div>;
  }
  return <div className="grid gap-1.5">{props.children}</div>;
}

interface ProviderSettingsFieldRowProps {
  readonly field: ProviderSettingsFieldModel;
  readonly value: unknown;
  readonly idPrefix: string;
  readonly variant: ProviderSettingsFormProps["variant"];
  readonly onChange: ProviderSettingsFormProps["onChange"];
}

function ProviderSettingsFieldRow({
  field,
  value,
  idPrefix,
  variant,
  onChange,
}: ProviderSettingsFieldRowProps) {
  const inputId = `${idPrefix}-${field.key}`;
  const currentStringValue = readProviderConfigString(value, field.key);
  const baseUrlPresets = readProviderConfigBaseUrlPresets(value, field.presetsKey);
  const selectedPresetIndex = baseUrlPresets.findIndex(
    (preset) => preset.url === currentStringValue,
  );
  const descriptionClassName =
    variant === "card"
      ? "mt-1 block text-xs text-muted-foreground"
      : "text-[11px] text-muted-foreground";
  const label = <span className="text-xs font-medium text-foreground">{field.label}</span>;
  const description = field.description ? (
    <span className={descriptionClassName}>{field.description}</span>
  ) : null;

  if (field.control === "switch") {
    return (
      <FieldFrame variant={variant}>
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            {label}
            {description}
          </div>
          <Switch
            checked={readProviderConfigBoolean(value, field.key, field.defaultBooleanValue)}
            onCheckedChange={(checked) =>
              onChange(nextProviderConfigWithFieldValue(value, field, Boolean(checked)))
            }
            aria-label={field.label}
          />
        </div>
      </FieldFrame>
    );
  }

  if (field.control === "base-url-presets") {
    const selectValue =
      currentStringValue.length === 0
        ? "__default"
        : selectedPresetIndex >= 0
          ? `preset:${selectedPresetIndex}`
          : "__custom";
    const canSaveCurrent =
      currentStringValue.trim().length > 0 &&
      !baseUrlPresets.some((preset) => preset.url === currentStringValue.trim());

    return (
      <FieldFrame variant={variant}>
        <div className="grid gap-1.5">
          <label htmlFor={inputId} className={cn(variant === "card" && "block")}>
            {label}
            {variant === "card" ? (
              <DraftInput
                id={inputId}
                className="mt-1.5"
                value={currentStringValue}
                onCommit={(next) => onChange(nextProviderConfigWithFieldValue(value, field, next))}
                placeholder={field.placeholder}
                spellCheck={false}
              />
            ) : (
              <Input
                id={inputId}
                className="bg-background"
                value={currentStringValue}
                onChange={(event) =>
                  onChange(nextProviderConfigWithFieldValue(value, field, event.target.value))
                }
                placeholder={field.placeholder}
                spellCheck={false}
              />
            )}
            {description}
          </label>
          <div className="flex items-center gap-2">
            <Select
              value={selectValue}
              onValueChange={(nextValue) => {
                if (nextValue === null) return;
                if (nextValue === "__default") {
                  onChange(nextProviderConfigWithFieldValue(value, field, ""));
                  return;
                }
                if (!nextValue.startsWith("preset:")) return;
                const preset = baseUrlPresets[Number(nextValue.slice("preset:".length))];
                if (preset === undefined) return;
                onChange(nextProviderConfigWithFieldValue(value, field, preset.url));
              }}
            >
              <SelectTrigger className="min-w-0 flex-1" aria-label={`${field.label} preset`}>
                <SelectValue>
                  {selectValue === "__default"
                    ? "Default / env"
                    : selectedPresetIndex >= 0
                      ? baseUrlPresets[selectedPresetIndex]?.name
                      : "Unsaved URL"}
                </SelectValue>
              </SelectTrigger>
              <SelectPopup align="start" alignItemWithTrigger={false}>
                <SelectItem value="__default">Default / env</SelectItem>
                {currentStringValue.length > 0 && selectedPresetIndex < 0 ? (
                  <SelectItem value="__custom">Unsaved URL</SelectItem>
                ) : null}
                {baseUrlPresets.map((preset, index) => (
                  <SelectItem key={`${preset.name}:${preset.url}`} value={`preset:${index}`}>
                    <span className="block min-w-0">
                      <span className="block truncate">{preset.name}</span>
                      <span className="block truncate text-muted-foreground text-xs">
                        {preset.url}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectPopup>
            </Select>
            <Button
              aria-label={`Save ${field.label} preset`}
              disabled={!canSaveCurrent}
              onClick={() => {
                const url = currentStringValue.trim();
                if (url.length === 0) return;
                onChange(
                  nextProviderConfigWithBaseUrlPreset(value, field, {
                    name: suggestBaseUrlPresetName(url),
                    url,
                  }),
                );
              }}
              size="icon"
              variant="outline"
            >
              <PlusIcon />
            </Button>
            <Button
              aria-label={`Delete ${field.label} preset`}
              disabled={selectedPresetIndex < 0}
              onClick={() =>
                onChange(nextProviderConfigWithoutBaseUrlPreset(value, field, selectedPresetIndex))
              }
              size="icon"
              variant="outline"
            >
              <Trash2Icon />
            </Button>
          </div>
        </div>
      </FieldFrame>
    );
  }

  if (field.control === "textarea") {
    return (
      <FieldFrame variant={variant}>
        <label htmlFor={inputId} className={cn(variant === "card" && "block")}>
          {label}
          <Textarea
            id={inputId}
            className={cn(variant === "card" && "mt-1.5")}
            value={currentStringValue}
            onChange={(event) =>
              onChange(nextProviderConfigWithFieldValue(value, field, event.target.value))
            }
            placeholder={field.placeholder}
            spellCheck={false}
          />
          {description}
        </label>
      </FieldFrame>
    );
  }

  const type = field.control === "password" ? "password" : undefined;
  return (
    <FieldFrame variant={variant}>
      <label htmlFor={inputId} className={cn(variant === "card" && "block")}>
        {label}
        {variant === "card" ? (
          <DraftInput
            id={inputId}
            className="mt-1.5"
            type={type}
            autoComplete={field.control === "password" ? "off" : undefined}
            value={currentStringValue}
            onCommit={(next) => onChange(nextProviderConfigWithFieldValue(value, field, next))}
            placeholder={field.placeholder}
            spellCheck={false}
          />
        ) : (
          <Input
            id={inputId}
            className="bg-background"
            type={type}
            autoComplete={field.control === "password" ? "off" : undefined}
            value={currentStringValue}
            onChange={(event) =>
              onChange(nextProviderConfigWithFieldValue(value, field, event.target.value))
            }
            placeholder={field.placeholder}
            spellCheck={false}
          />
        )}
        {description}
      </label>
    </FieldFrame>
  );
}

export function ProviderSettingsForm({
  definition,
  value,
  idPrefix,
  variant,
  onChange,
}: ProviderSettingsFormProps) {
  const fields = useMemo(() => deriveProviderSettingsFields(definition), [definition]);

  if (fields.length === 0) {
    return null;
  }

  return (
    <>
      {fields.map((field) => (
        <ProviderSettingsFieldRow
          key={field.key}
          field={field}
          value={value}
          idPrefix={idPrefix}
          variant={variant}
          onChange={onChange}
        />
      ))}
    </>
  );
}
