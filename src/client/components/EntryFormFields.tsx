import type {
  AllergyPayload,
  ClinicalCategory,
  ClinicalPayload,
  DiagnosisPayload,
  EncounterPayload,
  MedicationPayload,
} from '../../contracts';

export interface EntryFormState {
  // DIAGNOSIS
  code: string;
  description: string;
  diagnosisSeverity: '' | 'MILD' | 'MODERATE' | 'SEVERE';
  // MEDICATION
  name: string;
  dosage: string;
  frequency: string;
  route: string;
  // ALLERGY
  substance: string;
  reaction: string;
  allergySeverity: 'MILD' | 'MODERATE' | 'SEVERE' | 'LIFE_THREATENING';
  // ENCOUNTER
  encounterType: 'OUTPATIENT' | 'INPATIENT' | 'TELEHEALTH' | 'EMERGENCY' | 'FOLLOW_UP';
  chiefComplaint: string;
  assessment: string;
  plan: string;
  // SHARED OPTIONAL
  notes: string;
}

export function createEmptyEntryFormState(): EntryFormState {
  return {
    code: '',
    description: '',
    diagnosisSeverity: '',
    name: '',
    dosage: '',
    frequency: '',
    route: '',
    substance: '',
    reaction: '',
    allergySeverity: 'MODERATE',
    encounterType: 'OUTPATIENT',
    chiefComplaint: '',
    assessment: '',
    plan: '',
    notes: '',
  };
}

export function createFormStateFromPayload(
  category: ClinicalCategory,
  payload: ClinicalPayload,
): EntryFormState {
  const base = createEmptyEntryFormState();
  switch (category) {
    case 'DIAGNOSIS': {
      const diag = payload as DiagnosisPayload;
      return {
        ...base,
        code: diag.code ?? '',
        description: diag.description ?? '',
        diagnosisSeverity: diag.severity ?? '',
        notes: diag.notes ?? '',
      };
    }
    case 'MEDICATION': {
      const med = payload as MedicationPayload;
      return {
        ...base,
        name: med.name ?? '',
        dosage: med.dosage ?? '',
        frequency: med.frequency ?? '',
        route: med.route ?? '',
        notes: med.notes ?? '',
      };
    }
    case 'ALLERGY': {
      const allergy = payload as AllergyPayload;
      return {
        ...base,
        substance: allergy.substance ?? '',
        reaction: allergy.reaction ?? '',
        allergySeverity: allergy.severity ?? 'MODERATE',
        notes: allergy.notes ?? '',
      };
    }
    case 'ENCOUNTER': {
      const encounter = payload as EncounterPayload;
      return {
        ...base,
        encounterType: encounter.encounterType ?? 'OUTPATIENT',
        chiefComplaint: encounter.chiefComplaint ?? '',
        assessment: encounter.assessment ?? '',
        plan: encounter.plan ?? '',
        notes: encounter.notes ?? '',
      };
    }
  }
}

export function buildPayloadFromFormState(
  category: ClinicalCategory,
  state: EntryFormState,
): { payload?: ClinicalPayload; validationError?: string } {
  const notes = state.notes.trim();

  switch (category) {
    case 'DIAGNOSIS': {
      const code = state.code.trim();
      const description = state.description.trim();
      if (!code || !description) {
        return { validationError: 'Diagnosis code and description are required.' };
      }
      const payload: DiagnosisPayload = {
        code,
        description,
        ...(state.diagnosisSeverity ? { severity: state.diagnosisSeverity } : {}),
        ...(notes ? { notes } : {}),
      };
      return { payload };
    }
    case 'MEDICATION': {
      const name = state.name.trim();
      const dosage = state.dosage.trim();
      const frequency = state.frequency.trim();
      const route = state.route.trim();
      if (!name || !dosage || !frequency) {
        return { validationError: 'Medication name, dosage, and frequency are required.' };
      }
      const payload: MedicationPayload = {
        name,
        dosage,
        frequency,
        ...(route ? { route } : {}),
        ...(notes ? { notes } : {}),
      };
      return { payload };
    }
    case 'ALLERGY': {
      const substance = state.substance.trim();
      const reaction = state.reaction.trim();
      if (!substance || !reaction) {
        return { validationError: 'Allergy substance and reaction are required.' };
      }
      const payload: AllergyPayload = {
        substance,
        reaction,
        severity: state.allergySeverity,
        ...(notes ? { notes } : {}),
      };
      return { payload };
    }
    case 'ENCOUNTER': {
      const chiefComplaint = state.chiefComplaint.trim();
      const assessment = state.assessment.trim();
      const plan = state.plan.trim();
      if (!chiefComplaint || !assessment) {
        return { validationError: 'Chief complaint and assessment are required.' };
      }
      const payload: EncounterPayload = {
        encounterType: state.encounterType,
        chiefComplaint,
        assessment,
        ...(plan ? { plan } : {}),
        ...(notes ? { notes } : {}),
      };
      return { payload };
    }
  }
}

interface EntryFormFieldsProps {
  idPrefix: string;
  category: ClinicalCategory;
  state: EntryFormState;
  disabled?: boolean;
  onChange: (patch: Partial<EntryFormState>) => void;
}

export function EntryFormFields({
  idPrefix,
  category,
  state,
  disabled = false,
  onChange,
}: EntryFormFieldsProps) {
  return (
    <>
      {category === 'DIAGNOSIS' && (
        <>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor={`${idPrefix}-code`} className="field-label">
                ICD / Diagnosis Code
              </label>
              <input
                id={`${idPrefix}-code`}
                type="text"
                className="input mono"
                placeholder="e.g., I10"
                value={state.code}
                onChange={(event) => onChange({ code: event.target.value })}
                required
                disabled={disabled}
              />
            </div>

            <div className="field">
              <label htmlFor={`${idPrefix}-diag-severity`} className="field-label">
                Severity (Optional)
              </label>
              <select
                id={`${idPrefix}-diag-severity`}
                className="select"
                value={state.diagnosisSeverity}
                onChange={(event) =>
                  onChange({
                    diagnosisSeverity: event.target.value as EntryFormState['diagnosisSeverity'],
                  })
                }
                disabled={disabled}
              >
                <option value="">Unspecified</option>
                <option value="MILD">MILD</option>
                <option value="MODERATE">MODERATE</option>
                <option value="SEVERE">SEVERE</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-description`} className="field-label">
              Diagnosis Description
            </label>
            <input
              id={`${idPrefix}-description`}
              type="text"
              className="input"
              placeholder="e.g., Essential (primary) hypertension"
              value={state.description}
              onChange={(event) => onChange({ description: event.target.value })}
              required
              disabled={disabled}
            />
          </div>
        </>
      )}

      {category === 'MEDICATION' && (
        <>
          <div className="field">
            <label htmlFor={`${idPrefix}-med-name`} className="field-label">
              Medication Name
            </label>
            <input
              id={`${idPrefix}-med-name`}
              type="text"
              className="input"
              placeholder="e.g., Lisinopril"
              value={state.name}
              onChange={(event) => onChange({ name: event.target.value })}
              required
              disabled={disabled}
            />
          </div>

          <div className="form-grid-2">
            <div className="field">
              <label htmlFor={`${idPrefix}-dosage`} className="field-label">
                Dosage
              </label>
              <input
                id={`${idPrefix}-dosage`}
                type="text"
                className="input"
                placeholder="e.g., 10 mg"
                value={state.dosage}
                onChange={(event) => onChange({ dosage: event.target.value })}
                required
                disabled={disabled}
              />
            </div>

            <div className="field">
              <label htmlFor={`${idPrefix}-frequency`} className="field-label">
                Frequency
              </label>
              <input
                id={`${idPrefix}-frequency`}
                type="text"
                className="input"
                placeholder="e.g., Once daily"
                value={state.frequency}
                onChange={(event) => onChange({ frequency: event.target.value })}
                required
                disabled={disabled}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-route`} className="field-label">
              Route (Optional)
            </label>
            <input
              id={`${idPrefix}-route`}
              type="text"
              className="input"
              placeholder="e.g., Oral"
              value={state.route}
              onChange={(event) => onChange({ route: event.target.value })}
              disabled={disabled}
            />
          </div>
        </>
      )}

      {category === 'ALLERGY' && (
        <>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor={`${idPrefix}-substance`} className="field-label">
                Substance
              </label>
              <input
                id={`${idPrefix}-substance`}
                type="text"
                className="input"
                placeholder="e.g., Penicillin"
                value={state.substance}
                onChange={(event) => onChange({ substance: event.target.value })}
                required
                disabled={disabled}
              />
            </div>

            <div className="field">
              <label htmlFor={`${idPrefix}-allergy-severity`} className="field-label">
                Severity
              </label>
              <select
                id={`${idPrefix}-allergy-severity`}
                className="select"
                value={state.allergySeverity}
                onChange={(event) =>
                  onChange({
                    allergySeverity: event.target.value as EntryFormState['allergySeverity'],
                  })
                }
                required
                disabled={disabled}
              >
                <option value="MILD">MILD</option>
                <option value="MODERATE">MODERATE</option>
                <option value="SEVERE">SEVERE</option>
                <option value="LIFE_THREATENING">LIFE_THREATENING</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-reaction`} className="field-label">
              Reaction
            </label>
            <input
              id={`${idPrefix}-reaction`}
              type="text"
              className="input"
              placeholder="e.g., Generalized urticaria"
              value={state.reaction}
              onChange={(event) => onChange({ reaction: event.target.value })}
              required
              disabled={disabled}
            />
          </div>
        </>
      )}

      {category === 'ENCOUNTER' && (
        <>
          <div className="field">
            <label htmlFor={`${idPrefix}-encounter-type`} className="field-label">
              Encounter Type
            </label>
            <select
              id={`${idPrefix}-encounter-type`}
              className="select"
              value={state.encounterType}
              onChange={(event) =>
                onChange({
                  encounterType: event.target.value as EntryFormState['encounterType'],
                })
              }
              required
              disabled={disabled}
            >
              <option value="OUTPATIENT">OUTPATIENT</option>
              <option value="INPATIENT">INPATIENT</option>
              <option value="TELEHEALTH">TELEHEALTH</option>
              <option value="EMERGENCY">EMERGENCY</option>
              <option value="FOLLOW_UP">FOLLOW_UP</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-chief-complaint`} className="field-label">
              Chief Complaint
            </label>
            <input
              id={`${idPrefix}-chief-complaint`}
              type="text"
              className="input"
              placeholder="e.g., Persistent morning headache"
              value={state.chiefComplaint}
              onChange={(event) => onChange({ chiefComplaint: event.target.value })}
              required
              disabled={disabled}
            />
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-assessment`} className="field-label">
              Clinical Assessment
            </label>
            <textarea
              id={`${idPrefix}-assessment`}
              className="textarea"
              placeholder="Summary of clinical findings and assessment..."
              value={state.assessment}
              onChange={(event) => onChange({ assessment: event.target.value })}
              required
              disabled={disabled}
            />
          </div>

          <div className="field">
            <label htmlFor={`${idPrefix}-plan`} className="field-label">
              Care Plan (Optional)
            </label>
            <textarea
              id={`${idPrefix}-plan`}
              className="textarea"
              placeholder="Follow-up plan, orders, or patient guidance..."
              value={state.plan}
              onChange={(event) => onChange({ plan: event.target.value })}
              disabled={disabled}
            />
          </div>
        </>
      )}

      <div className="field">
        <label htmlFor={`${idPrefix}-notes`} className="field-label">
          Clinical Notes (Optional)
        </label>
        <textarea
          id={`${idPrefix}-notes`}
          className="textarea"
          placeholder="Additional clinical context..."
          value={state.notes}
          onChange={(event) => onChange({ notes: event.target.value })}
          disabled={disabled}
        />
      </div>
    </>
  );
}
