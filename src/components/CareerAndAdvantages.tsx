import React from 'react';
import { 
  Card, 
  CardContent, 
  Typography, 
  Grid, 
  TextField,
  FormControlLabel,
  Checkbox,
  Select,
  MenuItem,
  InputLabel,
  FormControl,
  FormHelperText,
  FormGroup,
  type SelectChangeEvent
} from '@mui/material';
import { useSaveStore, type DFCareer, DAGGERFALL_SKILLS } from '../store/useSaveStore';
import {
  ATTACK_MODIFIER_FIELDS, CAREER_FLAG_FIELDS, SPELL_POINT_MULTIPLIERS, attackModifierName, formatFlags, parseFlags,
} from '../data/dfuEnums';
import { maxVitals } from '../data/statusEffects';

export const CareerAndAdvantages: React.FC = () => {
  const saveData = useSaveStore((state) => state.saveData);
  const updateCareerField = useSaveStore((state) => state.updateCareerField);
  const setSpellPointMultiplier = useSaveStore((state) => state.setSpellPointMultiplier);

  if (!saveData?.playerData?.playerEntity?.careerTemplate) {
    return null;
  }

  const career = saveData.playerData.playerEntity.careerTemplate;
  // The game uses the number, so it decides what's shown. Anything else (e.g. from a mod) gets its own entry.
  const spellPoints = SPELL_POINT_MULTIPLIERS.find((entry) => entry.multiplier === career.SpellPointMultiplierValue);

  const handleNumberChange = (field: keyof DFCareer) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (!isNaN(val)) {
      updateCareerField(field, val);
    }
  };

  const handleBooleanChange = (field: keyof DFCareer) => (e: React.ChangeEvent<HTMLInputElement>) => {
    updateCareerField(field, e.target.checked);
  };

  const handleSelectChange = (field: keyof DFCareer) => (e: SelectChangeEvent) => {
    updateCareerField(field, e.target.value as string);
  };

  // Written in the exact form DFU reads (see src/data/dfuEnums.ts); ", " would stop the save loading.
  const handleStringFlagChange = (field: keyof DFCareer, flagStr: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const flags = parseFlags(career[field]).filter((name) => name !== flagStr);
    if (e.target.checked) {
      flags.push(flagStr);
    }
    updateCareerField(field, formatFlags(flags, CAREER_FLAG_FIELDS[field as string]));
  };

  const hasStringFlag = (fieldValue: string | undefined, flagStr: string) => parseFlags(fieldValue).includes(flagStr);

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Career & Advantages
        </Typography>
        <Grid container spacing={3}>
          
          {/* Multipliers & Hit Points */}
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth
              label="Skill Advancement Multiplier"
              type="number"
              slotProps={{ htmlInput: { step: 0.01 } }}
              value={career.AdvancementMultiplier || 1.0}
              onChange={handleNumberChange('AdvancementMultiplier')}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              fullWidth
              label="Hit Points Per Level"
              type="number"
              value={career.HitPointsPerLevel || 0}
              onChange={handleNumberChange('HitPointsPerLevel')}
            />
          </Grid>

          {/* Class Skills */}
          <Grid size={12}>
            <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>Class Skills</Typography>
            
            <Typography variant="body2" color="text.secondary" gutterBottom>Primary Skills</Typography>
            <Grid container spacing={2}>
              {[1, 2, 3].map((num) => (
                <Grid size={{ xs: 12, sm: 4 }} key={`primary-${num}`}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Primary Skill {num}</InputLabel>
                    <Select
                      value={(career[`PrimarySkill${num}`] as string) || 'None'}
                      label={`Primary Skill ${num}`}
                      onChange={handleSelectChange(`PrimarySkill${num}` as keyof DFCareer)}
                    >
                      <MenuItem value="None">None</MenuItem>
                      {[...DAGGERFALL_SKILLS].sort((a, b) => a.localeCompare(b)).map(skill => (
                        <MenuItem key={skill} value={skill}>{skill.replace(/([A-Z])/g, ' $1').trim()}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              ))}
            </Grid>

            <Typography variant="body2" color="text.secondary" gutterBottom sx={{ mt: 2 }}>Major Skills</Typography>
            <Grid container spacing={2}>
              {[1, 2, 3].map((num) => (
                <Grid size={{ xs: 12, sm: 4 }} key={`major-${num}`}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Major Skill {num}</InputLabel>
                    <Select
                      value={(career[`MajorSkill${num}`] as string) || 'None'}
                      label={`Major Skill ${num}`}
                      onChange={handleSelectChange(`MajorSkill${num}` as keyof DFCareer)}
                    >
                      <MenuItem value="None">None</MenuItem>
                      {[...DAGGERFALL_SKILLS].sort((a, b) => a.localeCompare(b)).map(skill => (
                        <MenuItem key={skill} value={skill}>{skill.replace(/([A-Z])/g, ' $1').trim()}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              ))}
            </Grid>

            <Typography variant="body2" color="text.secondary" gutterBottom sx={{ mt: 2 }}>Minor Skills</Typography>
            <Grid container spacing={2}>
              {[1, 2, 3, 4, 5, 6].map((num) => (
                <Grid size={{ xs: 12, sm: 4 }} key={`minor-${num}`}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Minor Skill {num}</InputLabel>
                    <Select
                      value={(career[`MinorSkill${num}`] as string) || 'None'}
                      label={`Minor Skill ${num}`}
                      onChange={handleSelectChange(`MinorSkill${num}` as keyof DFCareer)}
                    >
                      <MenuItem value="None">None</MenuItem>
                      {[...DAGGERFALL_SKILLS].sort((a, b) => a.localeCompare(b)).map(skill => (
                        <MenuItem key={skill} value={skill}>{skill.replace(/([A-Z])/g, ' $1').trim()}</MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </Grid>
              ))}
            </Grid>
          </Grid>

          {/* Booleans (Advantages/Disadvantages) */}
          <Grid size={12}>
            <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>Special Abilities</Typography>
            <FormGroup row>
              <FormControlLabel control={<Checkbox checked={career.AcuteHearing || false} onChange={handleBooleanChange('AcuteHearing')} />} label="Acute Hearing" />
              <FormControlLabel control={<Checkbox checked={career.Athleticism || false} onChange={handleBooleanChange('Athleticism')} />} label="Athleticism" />
              <FormControlLabel control={<Checkbox checked={career.AdrenalineRush || false} onChange={handleBooleanChange('AdrenalineRush')} />} label="Adrenaline Rush" />
              <FormControlLabel control={<Checkbox checked={career.NoRegenSpellPoints || false} onChange={handleBooleanChange('NoRegenSpellPoints')} />} label="No Regen Spell Points" />
              <FormControlLabel control={<Checkbox checked={career.DamageFromSunlight || false} onChange={handleBooleanChange('DamageFromSunlight')} />} label="Damage From Sunlight" />
              <FormControlLabel control={<Checkbox checked={career.DamageFromHolyPlaces || false} onChange={handleBooleanChange('DamageFromHolyPlaces')} />} label="Damage From Holy Places" />
            </FormGroup>
          </Grid>

          {/* Enumerations (Tolerances) */}
          <Grid size={12}>
            <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>Tolerances</Typography>
            <Grid container spacing={2}>
              {['Paralysis', 'Magic', 'Poison', 'Fire', 'Frost', 'Shock', 'Disease'].map((tol) => (
                <Grid size={{ xs: 12, sm: 4 }} key={tol}>
                  <FormControl fullWidth size="small">
                    <InputLabel>{tol}</InputLabel>
                    <Select
                      value={(career[tol as keyof DFCareer] as string) || 'Normal'}
                      label={tol}
                      onChange={handleSelectChange(tol as keyof DFCareer)}
                    >
                      <MenuItem value="Normal">Normal</MenuItem>
                      <MenuItem value="Immune">Immune</MenuItem>
                      <MenuItem value="Resistant">Resistant</MenuItem>
                      <MenuItem value="LowTolerance">Low Tolerance</MenuItem>
                      <MenuItem value="CriticalWeakness">Critical Weakness</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              ))}
            </Grid>
          </Grid>

          {/* Magic Flags */}
          <Grid size={12}>
            <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>Magic Abilities</Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Spell Point Multiplier</InputLabel>
                  <Select
                    value={spellPoints?.name ?? 'other'}
                    label="Spell Point Multiplier"
                    onChange={(e) => setSpellPointMultiplier(e.target.value)}
                  >
                    {!spellPoints && (
                      <MenuItem value="other" disabled>{career.SpellPointMultiplierValue ?? 'Not set'}</MenuItem>
                    )}
                    {SPELL_POINT_MULTIPLIERS.map(({ name, multiplier }) => (
                      <MenuItem key={name} value={name}>{multiplier.toFixed(2)} × Intelligence</MenuItem>
                    ))}
                  </Select>
                  <FormHelperText>Maximum magicka: {maxVitals(saveData.playerData.playerEntity).magicka}</FormHelperText>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Spell Absorption</InputLabel>
                  <Select value={career.SpellAbsorption || 'None'} label="Spell Absorption" onChange={handleSelectChange('SpellAbsorption')}>
                    <MenuItem value="None">None</MenuItem>
                    <MenuItem value="InLight">In Light</MenuItem>
                    <MenuItem value="InDarkness">In Darkness</MenuItem>
                    <MenuItem value="Always">Always</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Regeneration</InputLabel>
                  <Select value={career.Regeneration || 'None'} label="Regeneration" onChange={handleSelectChange('Regeneration')}>
                    <MenuItem value="None">None</MenuItem>
                    <MenuItem value="InLight">In Light</MenuItem>
                    <MenuItem value="InDarkness">In Darkness</MenuItem>
                    <MenuItem value="InWater">In Water</MenuItem>
                    <MenuItem value="Always">Always</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Rapid Healing</InputLabel>
                  <Select value={career.RapidHealing || 'None'} label="Rapid Healing" onChange={handleSelectChange('RapidHealing')}>
                    <MenuItem value="None">None</MenuItem>
                    <MenuItem value="InLight">In Light</MenuItem>
                    <MenuItem value="InDarkness">In Darkness</MenuItem>
                    <MenuItem value="Always">Always</MenuItem>
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
          </Grid>

          {/* Bonus / phobia by enemy type */}
          <Grid size={12}>
            <Typography variant="subtitle1" sx={{ mt: 2 }}>Bonus / Phobia Against Enemies</Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              A bonus adds your level to the damage you deal to that enemy type; a phobia subtracts it.
            </Typography>
            <Grid container spacing={2} sx={{ mt: 1 }}>
              {ATTACK_MODIFIER_FIELDS.map(({ field, label }) => (
                <Grid size={{ xs: 12, sm: 3 }} key={field}>
                  <FormControl fullWidth size="small">
                    <InputLabel>{label}</InputLabel>
                    <Select value={attackModifierName(career[field]) ?? 'Normal'} label={label} onChange={handleSelectChange(field)}>
                      <MenuItem value="Normal">Normal</MenuItem>
                      <MenuItem value="Bonus">Bonus</MenuItem>
                      <MenuItem value="Phobia">Phobia</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
              ))}
            </Grid>
          </Grid>

          {/* Forbidden Materials (Bitwise Checkboxes) */}
          <Grid size={12}>
            <Typography variant="subtitle1" gutterBottom sx={{ mt: 2 }}>Forbidden Materials</Typography>
            <FormGroup row>
              {[
                { label: 'Iron', val: 'Iron' },
                { label: 'Steel', val: 'Steel' },
                { label: 'Silver', val: 'Silver' },
                { label: 'Elven', val: 'Elven' },
                { label: 'Dwarven', val: 'Dwarven' },
                { label: 'Mithril', val: 'Mithril' },
                { label: 'Adamantium', val: 'Adamantium' },
                { label: 'Ebony', val: 'Ebony' },
                { label: 'Orcish', val: 'Orcish' },
                { label: 'Daedric', val: 'Daedric' }
              ].map(mat => (
                <FormControlLabel 
                  key={mat.label}
                  control={<Checkbox checked={hasStringFlag(career.ForbiddenMaterials, mat.val)} onChange={handleStringFlagChange('ForbiddenMaterials', mat.val)} />} 
                  label={mat.label} 
                />
              ))}
            </FormGroup>
          </Grid>

          {/* Forbidden Shields & Armors */}
          <Grid size={12}>
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography variant="subtitle1" gutterBottom>Forbidden Shields</Typography>
                <FormGroup row>
                  {[
                    { label: 'Buckler', val: 'Buckler' },
                    { label: 'Round Shield', val: 'RoundShield' },
                    { label: 'Kite Shield', val: 'KiteShield' },
                    { label: 'Tower Shield', val: 'TowerShield' },
                  ].map(sh => (
                    <FormControlLabel 
                      key={sh.label}
                      control={<Checkbox checked={hasStringFlag(career.ForbiddenShields, sh.val)} onChange={handleStringFlagChange('ForbiddenShields', sh.val)} />} 
                      label={sh.label} 
                    />
                  ))}
                </FormGroup>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography variant="subtitle1" gutterBottom>Forbidden Armors</Typography>
                <FormGroup row>
                  {[
                    { label: 'Leather', val: 'Leather' },
                    { label: 'Chain', val: 'Chain' },
                    { label: 'Plate', val: 'Plate' },
                  ].map(ar => (
                    <FormControlLabel 
                      key={ar.label}
                      control={<Checkbox checked={hasStringFlag(career.ForbiddenArmors, ar.val)} onChange={handleStringFlagChange('ForbiddenArmors', ar.val)} />} 
                      label={ar.label} 
                    />
                  ))}
                </FormGroup>
              </Grid>
            </Grid>
          </Grid>

        </Grid>
      </CardContent>
    </Card>
  );
};
