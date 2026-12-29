// Turns a Change into what the change list shows: a section, a label and formatted values.
import { REGION_NAMES } from '../data/regions';
import { guildName } from '../data/guilds';
import { crimeLabel, crimeName, punishmentLabel } from '../data/legal';
import { describeAffliction, type EffectBundle } from '../data/statusEffects';
import { ATTACK_MODIFIER_FIELDS, SPELL_POINT_MULTIPLIERS } from '../data/dfuEnums';
import { formatGameTime } from './daggerfallDate';
import { propertyPath, type Change } from './saveDiff';

export interface LabelContext {
  /** Faction id → name, from FactionData.txt; used for guild memberships. */
  factionNames?: Map<number, string>;
  /** Guild group → membership variant (knightly and holy orders need it to name the faction). */
  guildVariants?: Map<number, number>;
}

const membershipName = (change: Change, context: LabelContext) => {
  const group = Number(recordKey(change));
  const record = (change.before ?? change.after) as { Value?: { variant?: number } } | undefined;
  const variant = context.guildVariants?.get(group) ?? record?.Value?.variant ?? 0;
  return guildName(group, variant, context.factionNames);
};

export interface ChangeLabel {
  section: string;
  label: string;
  before: string;
  after: string;
}

export const SECTION_ORDER = [
  'Character', 'Career & Advantages', 'Stats & Skills', 'Inventory', 'Wagon', 'Finances',
  'Factions & Reputation', 'Crime & Law', 'Status Effects', 'Quest Flags', 'Location & Time', 'Other',
];

const ITEM_FIELDS: Record<string, string> = {
  hits1: 'condition', hits2: 'max condition', hits3: 'hits3', stackCount: 'stack', value1: 'value', weightInKg: 'weight',
};

/** "AcuteHearing" → "Acute Hearing", "reputationCommoners" → "Reputation Commoners". */
export const spacedName = (name: string) =>
  name.replace(/([a-z])([A-Z0-9])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

export const formatValue = (value: unknown): string => {
  if (value === undefined || value === null) return '(none)';
  if (typeof value === 'boolean') return value ? 'on' : 'off';
  if (typeof value === 'string') return value === '' ? '(none)' : value;
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  if (Array.isArray(value)) return `${value.length} ${value.length === 1 ? 'entry' : 'entries'}`;
  return `${Object.keys(value as object).length} fields`;
};

const lastProperty = (change: Change) => {
  const last = change.path[change.path.length - 1];
  return typeof last === 'string' ? last : typeof last === 'number' ? `#${last}` : '';
};

export const labelChange = (change: Change, context: LabelContext = {}): ChangeLabel => {
  const path = propertyPath(change.path);
  const field = lastProperty(change);
  const values = { before: formatValue(change.before), after: formatValue(change.after) };
  const recordName = change.record?.name ?? '';

  // Whole records added or removed.
  if (change.kind !== 'changed') {
    const verb = change.kind === 'added' ? 'Added' : 'Removed';
    const section = sectionFor(change, path);
    const name = path === 'playerData.guildMemberships' ? membershipName(change, context) : recordName;
    return { section, label: `${verb}: ${name}`, before: '', after: '' };
  }

  if (change.file === 'faction') {
    if (path.startsWith('factionDict')) {
      return { section: 'Factions & Reputation', label: `${recordName} – ${field === 'rep' ? 'reputation' : spacedName(field)}`, ...values };
    }
    return { section: 'Factions & Reputation', label: path, ...values };
  }

  if (path === 'dateAndTime.gameTime') {
    const format = (value: unknown) => (typeof value === 'number' ? formatGameTime(value, true) : formatValue(value));
    return { section: 'Location & Time', label: 'In-game time', before: format(change.before), after: format(change.after) };
  }

  const entity = 'playerData.playerEntity.';
  const under = (prefix: string) => path.startsWith(prefix);

  if (under(`${entity}stats.`) || under(`${entity}skills.`)) {
    return { section: 'Stats & Skills', label: spacedName(field), ...values };
  }
  if (under(`${entity}careerTemplate.`)) {
    const enemies = ATTACK_MODIFIER_FIELDS.find((entry) => entry.field === field);
    if (enemies) return { section: 'Career & Advantages', label: `Attack against ${enemies.label}`, ...values };
    if (field === 'SpellPointMultiplier') {
      const format = (value: unknown) => {
        const option = SPELL_POINT_MULTIPLIERS.find((entry) => entry.name === value);
        return option ? `${option.multiplier} × INT` : formatValue(value);
      };
      return { section: 'Career & Advantages', label: 'Spell Point Multiplier', before: format(change.before), after: format(change.after) };
    }
    return { section: 'Career & Advantages', label: spacedName(field), ...values };
  }
  if (under(`${entity}items.`) || under(`${entity}wagonItems.`)) {
    const section = under(`${entity}items.`) ? 'Inventory' : 'Wagon';
    return { section, label: `${recordName} – ${ITEM_FIELDS[field] ?? spacedName(field)}`, ...values };
  }
  if (under(`${entity}globalVars.`)) {
    return { section: 'Quest Flags', label: recordName, ...values };
  }
  if (path === `${entity}goldPieces`) {
    return { section: 'Finances', label: 'Gold', ...values };
  }
  if (under('bankAccounts.')) {
    const region = Number(recordKey(change));
    const regionName = REGION_NAMES[region] ?? `region ${region}`;
    const what = field === 'accountGold' ? 'balance' : field === 'loanTotal' ? 'loan' : spacedName(field);
    return { section: 'Finances', label: `Bank (${regionName}) – ${what}`, ...values };
  }
  if (under('playerData.guildMemberships.')) {
    // Keyed by guild group, not faction id (see src/data/guilds.ts).
    return { section: 'Factions & Reputation', label: `${membershipName(change, context)} – ${field === 'rank' ? 'rank' : spacedName(field)}`, ...values };
  }
  if (under(`${entity}reputation`)) {
    return { section: 'Factions & Reputation', label: spacedName(field).replace(/^Reputation /, 'Reputation: '), ...values };
  }
  if (under('playerData.playerPosition.position.')) {
    return { section: 'Location & Time', label: `Position ${field.toUpperCase()}`, ...values };
  }
  if (under('playerData.playerPosition.buildingDiscoveryData.')) {
    return { section: 'Location & Time', label: `Building – ${spacedName(field).toLowerCase()}`, ...values };
  }
  if (under('playerData.playerPosition.')) {
    return { section: 'Location & Time', label: spacedName(field), ...values };
  }
  if (path.startsWith(`${entity}regionData`)) {
    const index = change.path.find((segment) => typeof segment === 'number');
    const regionName = typeof index === 'number' ? REGION_NAMES[index] ?? `region ${index}` : 'region';
    if (field === 'SeverePunishmentFlags') {
      const format = (value: unknown) => (typeof value === 'number' ? punishmentLabel(value) : formatValue(value));
      return { section: 'Crime & Law', label: `${regionName} – punishment`, before: format(change.before), after: format(change.after) };
    }
    const what = field === 'LegalRep' ? 'legal reputation' : spacedName(field);
    return { section: 'Crime & Law', label: `${regionName} – ${what}`, ...values };
  }
  if (path === `${entity}instancedEffectBundles` && Array.isArray(change.before) && Array.isArray(change.after)) {
    // Bundles that weren't touched keep their identity (Immer), so what's missing from after was removed.
    const kept = new Set(change.after);
    const removed = (change.before as EffectBundle[])
      .map((bundle, index) => (kept.has(bundle) ? null : describeAffliction(bundle, index)?.name ?? 'an effect'))
      .filter((name): name is string => name !== null);
    if (removed.length > 0) {
      return { section: 'Status Effects', label: `Cured: ${removed.join(', ')}`, before: '', after: '' };
    }
    return { section: 'Status Effects', label: 'Active effects', ...values };
  }
  if (path === `${entity}currentFatigue`) {
    // Saved 64 times larger than the game shows it (DaggerfallEntity.FatigueMultiplier).
    const format = (value: unknown) => (typeof value === 'number' ? String(Math.floor(value / 64)) : formatValue(value));
    return { section: 'Character', label: 'Current Fatigue', before: format(change.before), after: format(change.after) };
  }
  if (path === `${entity}crimeCommitted`) {
    const format = (value: unknown) => { const name = crimeName(value); return name ? crimeLabel(name) : formatValue(value); };
    return { section: 'Crime & Law', label: 'Wanted for', before: format(change.before), after: format(change.after) };
  }
  if (path === `${entity}haveShownSurrenderToGuardsDialogue`) {
    return { section: 'Crime & Law', label: 'Guards asked to surrender', ...values };
  }
  if (path === `${entity}equipTable`) {
    return { section: 'Inventory', label: `Equipment slot ${field.replace('#', '')}`, ...values };
  }
  if (change.path.length === 3 && under(entity)) {
    return { section: 'Character', label: spacedName(field), ...values };
  }
  return { section: 'Other', label: path + (typeof change.path[change.path.length - 1] === 'number' ? ` ${field}` : ''), ...values };
};

const recordKey = (change: Change) => {
  const keyed = change.path.find((segment) => typeof segment === 'object');
  return typeof keyed === 'object' ? keyed.value : undefined;
};

const sectionFor = (change: Change, path: string) => {
  if (change.file === 'faction') return 'Factions & Reputation';
  if (path === 'playerData.playerEntity.items') return 'Inventory';
  if (path === 'playerData.playerEntity.wagonItems') return 'Wagon';
  if (path === 'playerData.playerEntity.globalVars') return 'Quest Flags';
  if (path === 'bankAccounts') return 'Finances';
  if (path === 'playerData.guildMemberships') return 'Factions & Reputation';
  return 'Other';
};
