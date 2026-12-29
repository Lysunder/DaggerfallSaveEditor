import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { produce } from 'immer';
import type { LoadedSave, SaveInfo } from '../../electron/saveTypes';
import type { Change } from '../utils/saveDiff';
import { revertChange as applyRevert, type RevertResult } from '../utils/revertChange';
import { LEGAL_REP_MAX, LEGAL_REP_MIN, type RegionLegalRecord } from '../data/legal';
import {
  findAfflictions, instancedBundles, maxVitals, referencedIdsWithin, type AfflictionKind, type EffectBundle,
} from '../data/statusEffects';
import { SPELL_POINT_MULTIPLIERS } from '../data/dfuEnums';
import { clampInt } from '../utils/numbers';
import type { NewItemData } from '../utils/itemBuilder';

interface Stats {
  Strength: number;
  Intelligence: number;
  Willpower: number;
  Agility: number;
  Endurance: number;
  Personality: number;
  Speed: number;
  Luck: number;
  [key: string]: number;
}

interface Skills {
  Medical: number;
  Etiquette: number;
  Streetwise: number;
  Jumping: number;
  Orcish: number;
  Harpy: number;
  Giantish: number;
  Dragonish: number;
  Nymph: number;
  Daedric: number;
  Spriggan: number;
  Centaurian: number;
  Impish: number;
  Lockpicking: number;
  Mercantile: number;
  Pickpocket: number;
  Stealth: number;
  Swimming: number;
  Climbing: number;
  Backstabbing: number;
  Dodging: number;
  Running: number;
  Destruction: number;
  Restoration: number;
  Illusion: number;
  Alteration: number;
  Thaumaturgy: number;
  Mysticism: number;
  ShortBlade: number;
  LongBlade: number;
  HandToHand: number;
  Axe: number;
  BluntWeapon: number;
  Archery: number;
  CriticalStrike: number;
  [key: string]: number;
}

export const DAGGERFALL_SKILLS = [
  'Medical', 'Etiquette', 'Streetwise', 'Jumping', 'Orcish', 'Harpy', 'Giantish',
  'Dragonish', 'Nymph', 'Daedric', 'Spriggan', 'Centaurian', 'Impish', 'Lockpicking',
  'Mercantile', 'Pickpocket', 'Stealth', 'Swimming', 'Climbing', 'Backstabbing',
  'Dodging', 'Running', 'Destruction', 'Restoration', 'Illusion', 'Alteration',
  'Thaumaturgy', 'Mysticism', 'ShortBlade', 'LongBlade', 'HandToHand', 'Axe',
  'BluntWeapon', 'Archery', 'CriticalStrike'
];

export interface Item {
  uid: number;
  shortName: string;
  itemGroup: string;
  weightInKg: number;
  value1: number;
  hits1: number;
  stackCount: number;
  [key: string]: any;
}

export interface GlobalVar {
  name: string;
  value: boolean;
  [key: string]: any;
}

export interface BankAccount {
  regionIndex: number;
  accountGold: number;
  loanTotal: number;
  [key: string]: any;
}

export interface DFCareer {
  Name: string;
  AdvancementMultiplier: number;
  HitPointsPerLevel: number;

  PrimarySkill1: string;
  PrimarySkill2: string;
  PrimarySkill3: string;
  MajorSkill1: string;
  MajorSkill2: string;
  MajorSkill3: string;
  MinorSkill1: string;
  MinorSkill2: string;
  MinorSkill3: string;
  MinorSkill4: string;
  MinorSkill5: string;
  MinorSkill6: string;
  
  // Tolerances
  Paralysis: string;
  Magic: string;
  Poison: string;
  Fire: string;
  Frost: string;
  Shock: string;
  Disease: string;
  
  // Spell Point Multiplier
  SpellPointMultiplier: string;
  SpellPointMultiplierValue: number;
  
  // Magic and Abilities
  DarknessPoweredMagery: string;
  LightPoweredMagery: string;
  SpellAbsorption: string;
  Regeneration: string;
  RapidHealing: string;
  
  // Booleans
  NoRegenSpellPoints: boolean;
  AcuteHearing: boolean;
  Athleticism: boolean;
  AdrenalineRush: boolean;
  DamageFromSunlight: boolean;
  DamageFromHolyPlaces: boolean;
  
  // Bitwise Flags
  ForbiddenMaterials: string;
  ForbiddenShields: string;
  ForbiddenArmors: string;
  ForbiddenProficiencies: string;
  ExpertProficiencies: string;
  
  // Modifiers
  UndeadAttackModifier: string;
  DaedraAttackModifier: string;
  HumanoidAttackModifier: string;
  AnimalsAttackModifier: string;
  
  [key: string]: any;
}

interface PlayerEntity {
  name: string;
  level: number;
  maxHealth: number;
  currentHealth: number;
  currentFatigue: number;
  currentMagicka: number;
  goldPieces: number;
  stats: Stats;
  skills: Skills;
  careerTemplate?: DFCareer;
  items: Item[];
  wagonItems?: Item[];
  equipTable?: number[];
  globalVars: GlobalVar[];
  reputationCommoners?: number;
  reputationMerchants?: number;
  reputationNobility?: number;
  reputationScholars?: number;
  reputationUnderworld?: number;
  reputationSupernaturalBeings?: number;
  reputationGuildMembers?: number;
  /** One record per region (62), indexed by region; see src/data/legal.ts. */
  regionData?: RegionLegalRecord[] | null;
  /** PlayerEntity.Crimes name of the crime the guards are after the player for, e.g. "None". */
  crimeCommitted?: string | number;
  haveShownSurrenderToGuardsDialogue?: boolean;
  /** Active effects (spells, diseases, poisons…); see src/data/statusEffects.ts. */
  instancedEffectBundles?: EffectBundle[] | null;
  startingLevelUpSkillSum?: number;
  currentLevelUpSkillSum?: number;
  [key: string]: any;
}

interface SaveGameData {
  header: {
    saveName: string;
    playTime: number;
  };
  /** DFU's next free ID for items and other objects; restored on load (SaveLoadManager). */
  currentUID?: number;
  playerData: {
    playerEntity: PlayerEntity;
    playerPosition?: {
      position: { x: number; y: number; z: number };
      yaw: number;
      pitch: number;
      worldPosX: number;
      worldPosZ: number;
      /** WeatherType name, e.g. "Overcast" (DFU writes enums by name). */
      weather: string | number;
      insideDungeon: boolean;
      insideBuilding: boolean;
      insideTavern: boolean;
      insideResidence: boolean;
      /** WorldContext name, e.g. "Exterior". */
      worldContext: string | number;
      buildingDiscoveryData?: {
        displayName?: string;
        /** DFLocation.BuildingTypes name, e.g. "Alchemist". */
        buildingType?: string | number;
        quality?: number;
        [key: string]: any;
      };
      [key: string]: any;
    };
    /** An array of { Key, Value }, or {} when empty (see membershipList in src/data/guilds.ts). */
    guildMemberships?: { Key: number; Value: { rank: number; [key: string]: any } }[] | Record<string, never>;
    vampireMemberships?: any[] | Record<string, never>;
    [key: string]: any;
  };
  bankAccounts: BankAccount[];
  bankDeeds?: {
    shipType: number;
    houses: any[];
    [key: string]: any;
  };
  dateAndTime?: {
    gameTime: number;
    [key: string]: any;
  };
  [key: string]: any;
}

// QuestData.txt and NotebookData.txt are loaded read-only and never written back.
export interface QuestSymbol {
  original: string;
  name: string;
}

export interface QuestActionSaveData {
  type: string;
  isComplete: boolean;
  debugSource?: string;
  actionSpecific?: any;
  [key: string]: any;
}

export interface QuestTaskSaveData {
  symbol: QuestSymbol;
  triggered: boolean;
  prevTriggered: boolean;
  dropped: boolean;
  type: string;
  globalVarName?: string | null;
  actions: QuestActionSaveData[];
  [key: string]: any;
}

export interface QuestLogEntry {
  stepID: number;
  messageID: number;
  dateTime: { Year: number; Month: number; Day: number; Hour: number; Minute: number; Second: number };
}

export interface QuestSaveData {
  uid: number;
  questName: string;
  displayName: string;
  questComplete: boolean;
  questSuccess: boolean;
  questTombstoned: boolean;
  activeLogMessages: QuestLogEntry[];
  messages: { id: number; lines: string[]; [key: string]: any }[];
  resources: { type: string; symbol: QuestSymbol; resourceSpecific?: any; [key: string]: any }[];
  tasks: QuestTaskSaveData[];
  [key: string]: any;
}

export interface QuestMachineData {
  quests: QuestSaveData[];
  [key: string]: any;
}

export interface NotebookData {
  finishedQuestEntries: string[][];
  [key: string]: any;
}

interface SaveStore {
  saveData: SaveGameData | null;
  factionData: any | null;
  questData: QuestMachineData | null;
  notebookData: NotebookData | null;
  /** SaveInfo.txt from the save folder (character and save name), if present. */
  saveInfo: SaveInfo | null;
  currentFilePath: string | null;
  /**
   * The save and faction data as loaded or last saved. Immer never mutates them and shares
   * untouched branches with the current data, so they cost nothing to keep. Diff against them
   * (src/utils/saveDiff.ts) to find unsaved changes; don't use reference equality for dirty state.
   */
  baselineSaveData: SaveGameData | null;
  baselineFactionData: any | null;
  /** Values fixed on load so DFU can read them; they show as "Repaired" and survive Discard. */
  repairs: EnumRepairEntry[];
  loadSaveData: (save: LoadedSave) => void;
  setRepairs: (repairs: EnumRepairEntry[]) => void;
  /** Makes the data that was just written the new baseline. Ignored if another save was loaded meanwhile. */
  markSaved: (filePath: string, savedData: SaveGameData, savedFactionData: any | null) => void;
  /** Returns to the baseline, keeping load-time repairs. */
  discardChanges: () => void;
  revertChange: (change: Change) => RevertResult;
  updatePlayerField: (field: keyof Omit<PlayerEntity, 'stats' | 'skills' | 'careerTemplate'>, value: number | string) => void;
  updateCareerField: (field: keyof DFCareer, value: any) => void;
  /** Sets the spell point multiplier by its DFU name; its name and number are saved separately and must agree. */
  setSpellPointMultiplier: (name: string) => void;
  updateStat: (stat: keyof Stats, value: number) => void;
  updateSkill: (skill: keyof Skills | string, value: number) => void;
  updateItem: (uid: number, updates: Partial<Item>) => void;
  deleteItem: (uid: number) => void;
  updateWagonItem: (uid: number, updates: Partial<Item>) => void;
  deleteWagonItem: (uid: number) => void;
  repairAllItems: (target: 'items' | 'wagonItems') => void;
  /** Adds new items (built by src/utils/itemBuilder.ts) with fresh IDs; returns the IDs given. */
  addItems: (target: 'items' | 'wagonItems', items: NewItemData[]) => number[];
  updateGlobalVar: (name: string, value: boolean) => void;
  updateBankAccount: (regionIndex: number, updates: Partial<BankAccount>) => void;
  updateGuildRank: (factionId: number, newRank: number) => void;
  updateFactionReputation: (factionId: number, newRep: number) => void;
  updatePlayerPosition: (updates: Partial<any>) => void;
  updatePlayerPositionCoords: (coords: Partial<{x: number, y: number, z: number}>) => void;
  updateBuildingDiscoveryData: (updates: Partial<any>) => void;
  updateGameTime: (deltaTick: number) => void;
  updateRegionLegal: (regionIndex: number, updates: Pick<RegionLegalRecord, 'LegalRep' | 'SeverePunishmentFlags'>) => void;
  setCrimeCommitted: (crime: string) => void;
  /** Clears the current crime, negative legal reputations, banishments and death sentences in every region. */
  clearLegalTrouble: () => void;
  /** Removes the effect bundles at these indices (diseases, poisons, harmful spells), as DFU's cures do. */
  cureAfflictions: (indices: number[]) => CureResult;
  /** Cures every curable affliction of one kind. */
  cureAllOfKind: (kind: Exclude<AfflictionKind, 'Curse'>) => CureResult;
  /** Sets current health, magicka or fatigue to its maximum. */
  restoreVital: (vital: 'health' | 'magicka' | 'fatigue') => void;
  reset: () => void;
}

export interface CureResult {
  cured: string[];
  /** Afflictions left in place, with the reason. */
  skipped: { name: string; reason: string }[];
}

export interface EnumRepairEntry {
  /** Change id (see changeId in saveDiff.ts), used to mark the row in the change list. */
  id: string;
  path: string[];
  value: unknown;
}

const setAtPath = (root: any, path: string[], value: unknown) => {
  const parent = path.slice(0, -1).reduce((node, key) => node?.[key], root);
  if (parent) parent[path[path.length - 1]] = value;
};

export const useSaveStore = create<SaveStore>()(
  immer((set, get) => ({
    saveData: null,
    factionData: null,
    questData: null,
    notebookData: null,
    saveInfo: null,
    currentFilePath: null,
    baselineSaveData: null,
    baselineFactionData: null,
    repairs: [],

    loadSaveData: (save) =>
      set((state) => {
        state.currentFilePath = save.filePath;
        state.saveData = save.data;
        state.baselineSaveData = save.data;
        state.baselineFactionData = save.factionData || null;
        state.repairs = [];
        state.factionData = save.factionData || null;
        state.questData = save.questData || null;
        state.notebookData = save.notebookData || null;
        state.saveInfo = save.saveInfo || null;
      }),

    updatePlayerField: (field, value) =>
      set((state) => {
        if (state.saveData?.playerData?.playerEntity) {
          (state.saveData.playerData.playerEntity as any)[field] = value;
        }
      }),

    updateCareerField: (field, value) =>
      set((state) => {
        if (state.saveData?.playerData?.playerEntity?.careerTemplate) {
          state.saveData.playerData.playerEntity.careerTemplate[field as keyof DFCareer] = value;
        }
      }),

    setSpellPointMultiplier: (name) =>
      set((state) => {
        const career = state.saveData?.playerData?.playerEntity?.careerTemplate;
        const option = SPELL_POINT_MULTIPLIERS.find((entry) => entry.name === name);
        if (!career || !option) return;
        career.SpellPointMultiplier = option.name;
        career.SpellPointMultiplierValue = option.multiplier;
      }),

    updateStat: (stat, value) =>
      set((state) => {
        if (state.saveData?.playerData?.playerEntity?.stats) {
          state.saveData.playerData.playerEntity.stats[stat] = value;
        }
      }),

    updateSkill: (skill, value) =>
      set((state) => {
        if (state.saveData?.playerData?.playerEntity?.skills) {
          state.saveData.playerData.playerEntity.skills[skill as keyof Skills] = value;
        }
      }),

    updateItem: (uid, updates) =>
      set((state) => {
        const items = state.saveData?.playerData?.playerEntity?.items;
        if (items) {
          const itemIndex = items.findIndex((i: Item) => i.uid === uid);
          if (itemIndex !== -1) {
            items[itemIndex] = { ...items[itemIndex], ...updates };
          }
        }
      }),

    deleteItem: (uid) =>
      set((state) => {
        const playerEntity = state.saveData?.playerData?.playerEntity;
        if (!playerEntity) return;
        const items = playerEntity.items;
        if (items) {
          const itemIndex = items.findIndex((i: Item) => i.uid === uid);
          if (itemIndex !== -1) {
            items.splice(itemIndex, 1);
          }
        }
        if (playerEntity.equipTable) {
          playerEntity.equipTable = playerEntity.equipTable.map(id => id === uid ? 0 : id);
        }
      }),

    updateWagonItem: (uid, updates) =>
      set((state) => {
        const items = state.saveData?.playerData?.playerEntity?.wagonItems;
        if (items) {
          const itemIndex = items.findIndex((i: Item) => i.uid === uid);
          if (itemIndex !== -1) {
            items[itemIndex] = { ...items[itemIndex], ...updates };
          }
        }
      }),

    deleteWagonItem: (uid) =>
      set((state) => {
        const items = state.saveData?.playerData?.playerEntity?.wagonItems;
        if (items) {
          const itemIndex = items.findIndex((i: Item) => i.uid === uid);
          if (itemIndex !== -1) {
            items.splice(itemIndex, 1);
          }
        }
      }),

    repairAllItems: (target) => 
      set((state) => {
        const items = state.saveData?.playerData?.playerEntity?.[target];
        if (items) {
          items.forEach((item: Item) => {
            if (typeof item.hits2 === 'number') item.hits1 = item.hits2;
          });
        }
      }),

    addItems: (target, newItems) => {
      const assigned: number[] = [];
      set((state) => {
        const saveData = state.saveData;
        const playerEntity = saveData?.playerData?.playerEntity;
        if (!saveData || !playerEntity) return;
        // Take IDs from DFU's counter, as DaggerfallUnity.NextUID does, and move the counter past
        // them so the game doesn't hand the same ID to the next item it creates.
        const used = new Set([...(playerEntity.items ?? []), ...(playerEntity.wagonItems ?? [])].map((item) => item.uid));
        // Without a usable counter, start after the highest item ID. IDs above 2^53 are BigInts
        // (see electron/saveJson.ts) and can't clash with the ordinary numbers given out here.
        const highest = [...used].reduce((max, uid) => (typeof uid === 'number' && uid > max ? uid : max), 0);
        let next = Number.isSafeInteger(saveData.currentUID) ? saveData.currentUID! : highest + 1;
        const list = (playerEntity[target] ??= []);
        for (const item of newItems) {
          while (used.has(next)) next += 1;
          used.add(next);
          list.push({ uid: next, ...item } as Item);
          assigned.push(next);
          next += 1;
        }
        saveData.currentUID = next;
      });
      return assigned;
    },

    updateGlobalVar: (name, value) =>
      set((state) => {
        const globalVars = state.saveData?.playerData?.playerEntity?.globalVars;
        if (globalVars) {
          const gvar = globalVars.find((g: GlobalVar) => g.name === name);
          if (gvar) {
            gvar.value = value;
          }
        }
      }),

    updateBankAccount: (regionIndex, updates) =>
      set((state) => {
        const bankAccounts = state.saveData?.bankAccounts;
        if (bankAccounts) {
          const account = bankAccounts.find((a: BankAccount) => a.regionIndex === regionIndex);
          if (account) {
            Object.assign(account, updates);
          }
        }
      }),

    updateGuildRank: (factionId, newRank) =>
      set((state) => {
        const memberships = state.saveData?.playerData?.guildMemberships;
        if (Array.isArray(memberships)) {
          const membership = memberships.find((m: any) => m.Key === factionId);
          if (membership && membership.Value) {
            membership.Value.rank = newRank;
          }
        }
      }),

    updateFactionReputation: (factionId, newRep) =>
      set((state) => {
        const factionDict = state.factionData?.factionDict;
        if (factionDict && Array.isArray(factionDict)) {
          const faction = factionDict.find((f: any) => f.Key === factionId);
          if (faction && faction.Value) {
            faction.Value.rep = newRep;
          }
        }
      }),

    updatePlayerPosition: (updates) =>
      set((state) => {
        if (state.saveData?.playerData?.playerPosition) {
          Object.assign(state.saveData.playerData.playerPosition, updates);
        }
      }),

    updatePlayerPositionCoords: (coords) =>
      set((state) => {
        if (state.saveData?.playerData?.playerPosition?.position) {
          Object.assign(state.saveData.playerData.playerPosition.position, coords);
        }
      }),

    updateBuildingDiscoveryData: (updates) =>
      set((state) => {
        const playerPos = state.saveData?.playerData?.playerPosition;
        if (playerPos) {
          if (!playerPos.buildingDiscoveryData) {
            playerPos.buildingDiscoveryData = {};
          }
          Object.assign(playerPos.buildingDiscoveryData, updates);
        }
      }),

    updateGameTime: (deltaTick) =>
      set((state) => {
        if (state.saveData?.dateAndTime) {
          state.saveData.dateAndTime.gameTime += deltaTick;
        }
      }),

    updateRegionLegal: (regionIndex, updates) =>
      set((state) => {
        const region = state.saveData?.playerData?.playerEntity?.regionData?.[regionIndex];
        if (!region) return;
        if (updates.LegalRep !== undefined) {
          region.LegalRep = Math.max(LEGAL_REP_MIN, Math.min(LEGAL_REP_MAX, Math.trunc(updates.LegalRep)));
        }
        if (updates.SeverePunishmentFlags !== undefined) region.SeverePunishmentFlags = updates.SeverePunishmentFlags;
      }),

    setCrimeCommitted: (crime) =>
      set((state) => {
        const playerEntity = state.saveData?.playerData?.playerEntity;
        if (!playerEntity) return;
        playerEntity.crimeCommitted = crime;
        // DFU only resets this once no guards are around; with no crime there's nothing to surrender for.
        if (crime === 'None' && playerEntity.haveShownSurrenderToGuardsDialogue) {
          playerEntity.haveShownSurrenderToGuardsDialogue = false;
        }
      }),

    cureAfflictions: (indices) => {
      // Decided outside the draft, on the plain save, so the reference check reads real data.
      const { saveData } = get();
      const playerEntity = saveData?.playerData?.playerEntity;
      const result: CureResult = { cured: [], skipped: [] };
      if (!saveData || !playerEntity) return result;
      const bundles = instancedBundles(playerEntity);
      const byIndex = new Map(findAfflictions(playerEntity).map((affliction) => [affliction.index, affliction]));
      const remove: number[] = [];
      for (const index of new Set(indices)) {
        const affliction = byIndex.get(index);
        if (!affliction) continue;
        if (affliction.kind === 'Curse' || affliction.notCurable) {
          result.skipped.push({ name: affliction.name, reason: affliction.notCurable ?? "The editor can't cure this." });
        } else if (referencedIdsWithin(saveData, bundles[index]).length > 0) {
          result.skipped.push({ name: affliction.name, reason: 'Other data in the save refers to it, so removing it could break the save.' });
        } else {
          remove.push(index);
          result.cured.push(affliction.name);
        }
      }
      if (remove.length === 0) return result;
      set((state) => {
        const list = state.saveData?.playerData?.playerEntity?.instancedEffectBundles;
        if (!Array.isArray(list)) return;
        for (const index of remove.sort((a, b) => b - a)) list.splice(index, 1);
      });
      return result;
    },

    cureAllOfKind: (kind) => {
      const playerEntity = get().saveData?.playerData?.playerEntity;
      const indices = findAfflictions(playerEntity).filter((affliction) => affliction.kind === kind).map((affliction) => affliction.index);
      return get().cureAfflictions(indices);
    },

    restoreVital: (vital) =>
      set((state) => {
        const playerEntity = state.saveData?.playerData?.playerEntity;
        if (!playerEntity) return;
        const max = clampInt(maxVitals(playerEntity)[vital]);
        const field = vital === 'health' ? 'currentHealth' : vital === 'magicka' ? 'currentMagicka' : 'currentFatigue';
        // Never lowers a value that's above the computed maximum (e.g. from an effect the editor doesn't model).
        const current = playerEntity[field];
        if (typeof current === 'number' && current >= max) return;
        playerEntity[field] = max;
      }),

    clearLegalTrouble: () =>
      set((state) => {
        const playerEntity = state.saveData?.playerData?.playerEntity;
        if (!playerEntity) return;
        // Assigned only where something changes, so untouched regions don't show up as edits.
        for (const region of playerEntity.regionData ?? []) {
          if (!region) continue;
          if ((region.LegalRep ?? 0) < 0) region.LegalRep = 0;
          if (region.SeverePunishmentFlags) region.SeverePunishmentFlags = 0;
        }
        if (playerEntity.crimeCommitted !== undefined && playerEntity.crimeCommitted !== 'None' && playerEntity.crimeCommitted !== 0) {
          playerEntity.crimeCommitted = 'None';
        }
        if (playerEntity.haveShownSurrenderToGuardsDialogue) playerEntity.haveShownSurrenderToGuardsDialogue = false;
      }),

    reset: () =>
      set((state) => {
        state.saveData = null;
        state.factionData = null;
        state.questData = null;
        state.notebookData = null;
        state.saveInfo = null;
        state.currentFilePath = null;
        state.baselineSaveData = null;
        state.baselineFactionData = null;
        state.repairs = [];
      }),

    setRepairs: (repairs) =>
      set((state) => {
        state.repairs = repairs;
      }),

    markSaved: (filePath, savedData, savedFactionData) =>
      set((state) => {
        if (state.currentFilePath !== filePath) return;
        state.baselineSaveData = savedData;
        state.baselineFactionData = savedFactionData;
        state.repairs = [];
      }),

    discardChanges: () => {
      // Built outside the store's draft so the baseline itself is never modified.
      const { baselineSaveData, baselineFactionData, repairs } = get();
      // Repairs aren't user edits: discarding them would bring back values DFU can't load.
      const restored = baselineSaveData && repairs.length > 0
        ? produce(baselineSaveData, (draft) => {
            for (const repair of repairs) setAtPath(draft, repair.path, repair.value);
          })
        : baselineSaveData;
      set((state) => {
        state.saveData = restored;
        state.factionData = baselineFactionData;
      });
    },

    revertChange: (change) => {
      // Baselines are read outside the draft so re-inserted records are the original objects.
      const { baselineSaveData, baselineFactionData } = get();
      let result: RevertResult = { applied: false, occupiedSlots: [] };
      set((state) => {
        if (change.file === 'save' && state.saveData) {
          result = applyRevert(state.saveData, baselineSaveData, change);
        } else if (change.file === 'faction' && state.factionData) {
          result = applyRevert(state.factionData, baselineFactionData, change);
        }
      });
      return result;
    },
  }))
);
