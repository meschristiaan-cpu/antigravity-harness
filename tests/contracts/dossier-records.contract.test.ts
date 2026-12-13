import { describe, expect, it } from 'vitest';
import {
  DomainError,
  isDomainError,
  type SessionUser,
} from '../../src/contracts';
import {
  createAuditService,
  createAuthService,
  createDossierService,
  createInMemoryRepositories,
} from '../../src/domain';

async function expectDomainError(
  fn: () => Promise<unknown> | unknown,
  expectedCode: DomainError['code'],
  expectedStatus: number,
): Promise<DomainError> {
  try {
    await fn();
  } catch (err) {
    expect(isDomainError(err)).toBe(true);
    if (isDomainError(err)) {
      expect(err.code).toBe(expectedCode);
      expect(err.statusCode).toBe(expectedStatus);
      return err;
    }
  }
  throw new Error(`Expected DomainError(${expectedCode}, ${expectedStatus}) to be thrown`);
}

function createActors() {
  const admin: SessionUser = {
    id: 'admin-1',
    email: 'admin@clinic.example',
    fullName: 'Clinic Admin',
    role: 'ADMIN',
  };
  const clinicianA: SessionUser = {
    id: 'clin-a',
    email: 'dr.a@clinic.example',
    fullName: 'Dr. Alice',
    role: 'CLINICIAN',
  };
  const clinicianB: SessionUser = {
    id: 'clin-b',
    email: 'dr.b@clinic.example',
    fullName: 'Dr. Bob',
    role: 'CLINICIAN',
  };
  const patientUser: SessionUser = {
    id: 'pat-user-1',
    email: 'patient@clinic.example',
    fullName: 'Jane Patient',
    role: 'PATIENT',
  };
  return { admin, clinicianA, clinicianB, patientUser };
}

describe('Patient Dossier & Immutable Clinical Entries Contract (AC-2, AC-3, AC-4, INV-D1, INV-D2)', () => {
  it('registers patients, enforces unique MRN (409), validates demographics (400), and isolates unassigned clinicians (403)', async () => {
    const { admin, clinicianA, clinicianB, patientUser } = createActors();
    const repos = createInMemoryRepositories();
    const audit = createAuditService({ audit: repos.audit });
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
      audit,
    });
    const dossier = createDossierService({
      patients: repos.patients,
      entries: repos.entries,
      auth,
      audit,
    });

    const created = await dossier.createPatient(clinicianA, {
      fullName: 'Elena Rostova',
      dateOfBirth: '1986-07-19',
      mrn: 'MRN-10001',
      assignedClinicianIds: [],
    });

    expect(created.id).toBeTruthy();
    expect(created.mrn).toBe('MRN-10001');
    expect(created.assignedClinicianIds).toContain(clinicianA.id);
    expect(created.createdBy).toBe(clinicianA.id);

    // Duplicate MRN returns 409
    await expectDomainError(
      () =>
        dossier.createPatient(admin, {
          fullName: 'Duplicate Person',
          dateOfBirth: '1990-01-01',
          mrn: 'MRN-10001',
          assignedClinicianIds: [clinicianB.id],
        }),
      'DUPLICATE_MRN',
      409,
    );

    // Invalid calendar DOB returns 400 without echoing PHI
    const validationErr = await expectDomainError(
      () =>
        dossier.createPatient(clinicianA, {
          fullName: 'Sensitive Name Secret',
          dateOfBirth: '2024-02-30',
          mrn: 'MRN-10002',
          assignedClinicianIds: [clinicianA.id],
        }),
      'VALIDATION_ERROR',
      400,
    );
    expect(validationErr.message).not.toContain('Sensitive Name Secret');

    // PATIENT role cannot create or list clinic patients
    await expectDomainError(
      () =>
        dossier.createPatient(patientUser, {
          fullName: 'Unauthorized Patient',
          dateOfBirth: '1995-03-14',
          mrn: 'MRN-10003',
          assignedClinicianIds: [],
        }),
      'AUTH_FORBIDDEN',
      403,
    );
    await expectDomainError(
      () => dossier.listPatients(patientUser),
      'AUTH_FORBIDDEN',
      403,
    );

    // List isolation: clinicianA sees created patient, clinicianB sees empty, admin sees all
    expect((await dossier.listPatients(clinicianA)).map((p) => p.id)).toEqual([created.id]);
    expect(await dossier.listPatients(clinicianB)).toEqual([]);
    expect((await dossier.listPatients(admin)).map((p) => p.id)).toEqual([created.id]);

    // Anti-IDOR on getPatient: unassigned clinician gets 403 for real & nonexistent IDs without leaking PHI
    const idorErr = await expectDomainError(
      () => dossier.getPatient(clinicianB, created.id),
      'AUTH_FORBIDDEN',
      403,
    );
    expect(idorErr.message).not.toContain('Elena Rostova');
    expect(idorErr.message).not.toContain('MRN-10001');

    await expectDomainError(
      () => dossier.getPatient(clinicianB, 'patient-does-not-exist'),
      'AUTH_FORBIDDEN',
      403,
    );

    // Denied access must be captured in the audit log
    const events = await repos.audit.listAllOrdered();
    expect(
      events.some(
        (e) =>
          e.actorId === clinicianB.id &&
          e.action === 'PATIENT_READ' &&
          e.outcome === 'DENIED',
      ),
    ).toBe(true);
  });

  it('appends structured clinical entries across all 4 categories, filters chronologically, and validates payloads', async () => {
    let tick = 0;
    const baseTime = new Date('2026-02-01T09:00:00.000Z').getTime();
    const now = () => new Date(baseTime + tick++ * 1000);

    const { clinicianA, clinicianB } = createActors();
    const repos = createInMemoryRepositories();
    const audit = createAuditService({ audit: repos.audit, now });
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
      audit,
      now,
    });
    const dossier = createDossierService({
      patients: repos.patients,
      entries: repos.entries,
      auth,
      audit,
      now,
    });

    const patient = await dossier.createPatient(clinicianA, {
      fullName: 'Marcus Vance',
      dateOfBirth: '1978-11-04',
      mrn: 'MRN-20001',
      assignedClinicianIds: [clinicianA.id],
    });

    const diag = await dossier.createEntry(clinicianA, patient.id, {
      category: 'DIAGNOSIS',
      payload: {
        code: 'J45.909',
        description: 'Unspecified asthma, uncomplicated',
        severity: 'MODERATE',
      },
    });
    const med = await dossier.createEntry(clinicianA, patient.id, {
      category: 'MEDICATION',
      payload: {
        name: 'Albuterol',
        dosage: '90 mcg',
        frequency: 'PRN',
      },
    });
    const allergy = await dossier.createEntry(clinicianA, patient.id, {
      category: 'ALLERGY',
      payload: {
        substance: 'Penicillin',
        reaction: 'Urticaria',
        severity: 'SEVERE',
      },
    });
    const encounter = await dossier.createEntry(clinicianA, patient.id, {
      category: 'ENCOUNTER',
      payload: {
        encounterType: 'OUTPATIENT',
        chiefComplaint: 'Shortness of breath',
        assessment: 'Mild exacerbation',
        plan: 'Continue inhaler',
      },
    });

    expect([diag, med, allergy, encounter].every((e) => e.status === 'ACTIVE')).toBe(true);
    expect([diag, med, allergy, encounter].every((e) => e.authorId === clinicianA.id)).toBe(true);

    // Chronological ordering
    const allEntries = await dossier.listEntries(clinicianA, patient.id);
    expect(allEntries.map((e) => e.id)).toEqual([diag.id, med.id, allergy.id, encounter.id]);

    // Category filter
    const allergiesOnly = await dossier.listEntries(clinicianA, patient.id, {
      category: 'ALLERGY',
    });
    expect(allergiesOnly).toHaveLength(1);
    expect(allergiesOnly[0]?.id).toBe(allergy.id);

    // Malformed payload rejected with 400 VALIDATION_ERROR
    await expectDomainError(
      () =>
        dossier.createEntry(clinicianA, patient.id, {
          category: 'ALLERGY',
          payload: {
            substance: '',
            reaction: 'Rash',
            severity: 'MILD',
          },
        }),
      'VALIDATION_ERROR',
      400,
    );

    // Unassigned clinician cannot create or list entries
    await expectDomainError(
      () => dossier.listEntries(clinicianB, patient.id),
      'AUTH_FORBIDDEN',
      403,
    );
    await expectDomainError(
      () =>
        dossier.createEntry(clinicianB, patient.id, {
          category: 'DIAGNOSIS',
          payload: { code: 'I10', description: 'Hypertension' },
        }),
      'AUTH_FORBIDDEN',
      403,
    );
  });

  it('enforces immutable clinical history: amend creates linked superseding entry, void marks terminal VOIDED, and terminal states reject further changes with 409', async () => {
    const { clinicianA } = createActors();
    const repos = createInMemoryRepositories();
    const audit = createAuditService({ audit: repos.audit });
    const auth = createAuthService({
      users: repos.users,
      sessions: repos.sessions,
      audit,
    });
    const dossier = createDossierService({
      patients: repos.patients,
      entries: repos.entries,
      auth,
      audit,
    });

    const patientA = await dossier.createPatient(clinicianA, {
      fullName: 'Patient Alpha',
      dateOfBirth: '1980-01-10',
      mrn: 'MRN-30001',
      assignedClinicianIds: [clinicianA.id],
    });
    const patientB = await dossier.createPatient(clinicianA, {
      fullName: 'Patient Beta',
      dateOfBirth: '1982-05-20',
      mrn: 'MRN-30002',
      assignedClinicianIds: [clinicianA.id],
    });

    const originalDiagnosis = await dossier.createEntry(clinicianA, patientA.id, {
      category: 'DIAGNOSIS',
      payload: {
        code: 'E11.9',
        description: 'Type 2 diabetes without complications',
        severity: 'MILD',
      },
    });

    // Reject amendment with missing/short reason or category-mismatched payload
    await expectDomainError(
      () =>
        dossier.amendEntry(clinicianA, patientA.id, originalDiagnosis.id, {
          reason: 'no',
          payload: {
            code: 'E11.65',
            description: 'Updated diagnosis',
          },
        }),
      'VALIDATION_ERROR',
      400,
    );

    await expectDomainError(
      () =>
        dossier.amendEntry(clinicianA, patientA.id, originalDiagnosis.id, {
          reason: 'Mismatched payload category',
          payload: {
            substance: 'Peanuts',
            reaction: 'Anaphylaxis',
            severity: 'LIFE_THREATENING',
          },
        }),
      'VALIDATION_ERROR',
      400,
    );

    // Cross-patient entry amendment must fail without touching patientA's entry
    await expectDomainError(
      () =>
        dossier.amendEntry(clinicianA, patientB.id, originalDiagnosis.id, {
          reason: 'Cross-patient attempt',
          payload: {
            code: 'E11.65',
            description: 'Tampered across patient',
          },
        }),
      'NOT_FOUND',
      404,
    );

    // Valid amendment creates new ACTIVE entry linked to original SUPERSEDED entry
    const amendedDiagnosis = await dossier.amendEntry(
      clinicianA,
      patientA.id,
      originalDiagnosis.id,
      {
        reason: 'Updated with HbA1c lab confirmation',
        payload: {
          code: 'E11.65',
          description: 'Type 2 diabetes mellitus with hyperglycemia',
          severity: 'MODERATE',
        },
      },
    );

    expect(amendedDiagnosis.id).not.toBe(originalDiagnosis.id);
    expect(amendedDiagnosis.status).toBe('ACTIVE');
    expect(amendedDiagnosis.supersedesEntryId).toBe(originalDiagnosis.id);
    expect(amendedDiagnosis.amendmentReason).toBe('Updated with HbA1c lab confirmation');

    const timeline = await dossier.listEntries(clinicianA, patientA.id);
    const persistedOriginal = timeline.find((e) => e.id === originalDiagnosis.id);
    expect(persistedOriginal?.status).toBe('SUPERSEDED');
    expect(persistedOriginal?.supersededByEntryId).toBe(amendedDiagnosis.id);
    // Original payload must remain untouched
    expect(persistedOriginal?.payload).toEqual(originalDiagnosis.payload);

    // Terminal SUPERSEDED entry rejects further amend or void with 409
    await expectDomainError(
      () =>
        dossier.amendEntry(clinicianA, patientA.id, originalDiagnosis.id, {
          reason: 'Re-amending superseded entry',
          payload: { code: 'E11.9', description: 'Illegal retry' },
        }),
      'TERMINAL_STATE_CONFLICT',
      409,
    );
    await expectDomainError(
      () =>
        dossier.voidEntry(clinicianA, patientA.id, originalDiagnosis.id, {
          reason: 'Voiding superseded entry',
        }),
      'TERMINAL_STATE_CONFLICT',
      409,
    );

    // Voiding ACTIVE entry transitions to terminal VOIDED state
    const allergy = await dossier.createEntry(clinicianA, patientA.id, {
      category: 'ALLERGY',
      payload: {
        substance: 'Latex',
        reaction: 'Contact dermatitis',
        severity: 'MILD',
      },
    });

    const voided = await dossier.voidEntry(clinicianA, patientA.id, allergy.id, {
      reason: 'Entered on wrong encounter chart',
    });
    expect(voided.status).toBe('VOIDED');
    expect(voided.voidReason).toBe('Entered on wrong encounter chart');
    expect(voided.voidedBy).toBe(clinicianA.id);
    expect(voided.voidedAt).toBeTruthy();

    // Terminal VOIDED entry rejects further amend or void with 409
    await expectDomainError(
      () =>
        dossier.voidEntry(clinicianA, patientA.id, allergy.id, {
          reason: 'Double void attempt',
        }),
      'TERMINAL_STATE_CONFLICT',
      409,
    );
    await expectDomainError(
      () =>
        dossier.amendEntry(clinicianA, patientA.id, allergy.id, {
          reason: 'Amending voided entry',
          payload: {
            substance: 'Latex',
            reaction: 'Severe rash',
            severity: 'MODERATE',
          },
        }),
      'TERMINAL_STATE_CONFLICT',
      409,
    );
  });
});
