import { describe, expect, it } from 'vitest';
import { isDomainError, type SessionUser } from '../../src/contracts';
import {
  createAuditService,
  createAuthService,
  createDossierService,
  createInMemoryRepositories,
} from '../../src/domain';

function createSetup() {
  let tick = 0;
  const base = new Date('2026-05-01T08:00:00.000Z').getTime();
  const now = () => new Date(base + tick++ * 1000);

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

  const admin: SessionUser = {
    id: 'admin-1',
    email: 'admin@clinic.example',
    fullName: 'Admin',
    role: 'ADMIN',
  };
  const clinA: SessionUser = {
    id: 'clin-a',
    email: 'a@clinic.example',
    fullName: 'Dr. A',
    role: 'CLINICIAN',
  };
  const patientUser: SessionUser = {
    id: 'pat-u-1',
    email: 'pat@clinic.example',
    fullName: 'Patient',
    role: 'PATIENT',
  };

  return { repos, audit, auth, dossier, admin, clinA, patientUser };
}

describe('Dossier & Immutable Clinical Records Unit Tests', () => {
  it('handles concurrent duplicate MRN registration with 409 DUPLICATE_MRN and deduplicates assignedClinicianIds', async () => {
    const { dossier, clinA } = createSetup();

    const [r1, r2] = await Promise.allSettled([
      dossier.createPatient(clinA, {
        fullName: 'Concurrent One',
        dateOfBirth: '1991-04-15',
        mrn: 'MRN-RACE-01',
        assignedClinicianIds: [clinA.id, clinA.id, 'clin-b'],
      }),
      dossier.createPatient(clinA, {
        fullName: 'Concurrent Two',
        dateOfBirth: '1992-04-15',
        mrn: 'MRN-RACE-01',
        assignedClinicianIds: [],
      }),
    ]);

    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled');
    const rejected = [r1, r2].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const created = fulfilled[0]?.status === 'fulfilled' ? fulfilled[0].value : null;
    expect(created?.assignedClinicianIds).toEqual([clinA.id, 'clin-b']);

    const err = rejected[0]?.status === 'rejected' ? rejected[0].reason : null;
    expect(isDomainError(err) && err.code === 'DUPLICATE_MRN' && err.statusCode === 409).toBe(true);
  });

  it('supports multi-step amendment chains, status filtering, and terminal state guards', async () => {
    const { dossier, clinA } = createSetup();

    const patient = await dossier.createPatient(clinA, {
      fullName: 'Chain Patient',
      dateOfBirth: '1975-06-22',
      mrn: 'MRN-CHAIN-1',
      assignedClinicianIds: [clinA.id],
    });

    const v1 = await dossier.createEntry(clinA, patient.id, {
      category: 'MEDICATION',
      payload: { name: 'Lisinopril', dosage: '10 mg', frequency: 'Once daily' },
    });

    const v2 = await dossier.amendEntry(clinA, patient.id, v1.id, {
      reason: 'Increased dosage after BP review',
      payload: { name: 'Lisinopril', dosage: '20 mg', frequency: 'Once daily' },
    });

    const v3 = await dossier.amendEntry(clinA, patient.id, v2.id, {
      reason: 'Switched to morning administration',
      payload: {
        name: 'Lisinopril',
        dosage: '20 mg',
        frequency: 'Once daily in morning',
        route: 'Oral',
      },
    });

    const activeEntries = await dossier.listEntries(clinA, patient.id, { status: 'ACTIVE' });
    const supersededEntries = await dossier.listEntries(clinA, patient.id, {
      status: 'SUPERSEDED',
    });

    expect(activeEntries.map((e) => e.id)).toEqual([v3.id]);
    expect(supersededEntries.map((e) => e.id)).toEqual([v1.id, v2.id]);
    expect(supersededEntries[0]?.supersededByEntryId).toBe(v2.id);
    expect(supersededEntries[1]?.supersededByEntryId).toBe(v3.id);

    // Reject void with too-short reason (400)
    let shortReasonErr: unknown;
    try {
      await dossier.voidEntry(clinA, patient.id, v3.id, { reason: 'no' });
    } catch (err) {
      shortReasonErr = err;
    }
    expect(
      isDomainError(shortReasonErr) &&
        shortReasonErr.code === 'VALIDATION_ERROR' &&
        shortReasonErr.statusCode === 400,
    ).toBe(true);

    // Void v3 -> terminal VOIDED
    const voidedV3 = await dossier.voidEntry(clinA, patient.id, v3.id, {
      reason: 'Medication discontinued due to cough',
    });
    expect(voidedV3.status).toBe('VOIDED');

    const voidedList = await dossier.listEntries(clinA, patient.id, { status: 'VOIDED' });
    expect(voidedList.map((e) => e.id)).toEqual([v3.id]);
  });

  it('rejects cross-patient void attempts with 404 and audits PATIENT role write denials', async () => {
    const { dossier, repos, clinA, patientUser } = createSetup();

    const p1 = await dossier.createPatient(clinA, {
      fullName: 'First Patient',
      dateOfBirth: '1988-01-01',
      mrn: 'MRN-X-1',
      assignedClinicianIds: [clinA.id],
    });
    const p2 = await dossier.createPatient(clinA, {
      fullName: 'Second Patient',
      dateOfBirth: '1989-02-02',
      mrn: 'MRN-X-2',
      assignedClinicianIds: [clinA.id],
    });

    const entry = await dossier.createEntry(clinA, p1.id, {
      category: 'ENCOUNTER',
      payload: {
        encounterType: 'TELEHEALTH',
        chiefComplaint: 'Follow-up',
        assessment: 'Stable',
      },
    });

    let crossErr: unknown;
    try {
      await dossier.voidEntry(clinA, p2.id, entry.id, {
        reason: 'Attempting cross-patient void',
      });
    } catch (err) {
      crossErr = err;
    }
    expect(isDomainError(crossErr) && crossErr.code === 'NOT_FOUND' && crossErr.statusCode === 404).toBe(true);

    let roleErr: unknown;
    try {
      await dossier.createEntry(patientUser, p1.id, {
        category: 'ENCOUNTER',
        payload: {
          encounterType: 'TELEHEALTH',
          chiefComplaint: 'Self note',
          assessment: 'N/A',
        },
      });
    } catch (err) {
      roleErr = err;
    }
    expect(isDomainError(roleErr) && roleErr.code === 'AUTH_FORBIDDEN' && roleErr.statusCode === 403).toBe(true);

    const events = await repos.audit.listAllOrdered();
    expect(
      events.some(
        (e) =>
          e.actorId === patientUser.id &&
          e.action === 'ENTRY_CREATE' &&
          e.outcome === 'DENIED',
      ),
    ).toBe(true);
  });

  it('serializes same-tick concurrent double-amend race with 409 TERMINAL_STATE_CONFLICT and zero orphaned entries', async () => {
    const { dossier, repos, clinA } = createSetup();

    const patient = await dossier.createPatient(clinA, {
      fullName: 'Race Amend Patient',
      dateOfBirth: '1984-03-11',
      mrn: 'MRN-RACE-AMEND',
      assignedClinicianIds: [clinA.id],
    });

    const original = await dossier.createEntry(clinA, patient.id, {
      category: 'DIAGNOSIS',
      payload: {
        code: 'I10',
        description: 'Essential hypertension',
        severity: 'MILD',
      },
    });

    const [r1, r2] = await Promise.allSettled([
      dossier.amendEntry(clinA, patient.id, original.id, {
        reason: 'First concurrent amendment',
        payload: {
          code: 'I10',
          description: 'Essential hypertension - revision A',
          severity: 'MODERATE',
        },
      }),
      dossier.amendEntry(clinA, patient.id, original.id, {
        reason: 'Second concurrent amendment',
        payload: {
          code: 'I10',
          description: 'Essential hypertension - revision B',
          severity: 'SEVERE',
        },
      }),
    ]);

    const fulfilled = [r1, r2].filter((r) => r.status === 'fulfilled');
    const rejected = [r1, r2].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const loserErr = rejected[0]?.status === 'rejected' ? rejected[0].reason : null;
    expect(
      isDomainError(loserErr) &&
        loserErr.code === 'TERMINAL_STATE_CONFLICT' &&
        loserErr.statusCode === 409,
    ).toBe(true);

    const winner = fulfilled[0]?.status === 'fulfilled' ? fulfilled[0].value : null;
    expect(winner).not.toBeNull();

    // Exactly 2 entries exist: the original (SUPERSEDED) and the single winning amendment (ACTIVE); zero orphans
    const allEntries = await repos.entries.listByPatient(patient.id);
    expect(allEntries).toHaveLength(2);
    const persistedOriginal = allEntries.find((e) => e.id === original.id);
    const activeEntries = allEntries.filter((e) => e.status === 'ACTIVE');
    expect(persistedOriginal?.status).toBe('SUPERSEDED');
    expect(persistedOriginal?.supersededByEntryId).toBe(winner?.id);
    expect(activeEntries).toHaveLength(1);
    expect(activeEntries[0]?.id).toBe(winner?.id);
  });

  it('serializes same-tick concurrent amend-vs-void race with 409 TERMINAL_STATE_CONFLICT and zero orphaned entries', async () => {
    const { dossier, repos, clinA } = createSetup();

    const patient = await dossier.createPatient(clinA, {
      fullName: 'Race Amend Void Patient',
      dateOfBirth: '1979-08-25',
      mrn: 'MRN-RACE-AV',
      assignedClinicianIds: [clinA.id],
    });

    const original = await dossier.createEntry(clinA, patient.id, {
      category: 'ALLERGY',
      payload: {
        substance: 'Aspirin',
        reaction: 'Hives',
        severity: 'MODERATE',
      },
    });

    const [amendRes, voidRes] = await Promise.allSettled([
      dossier.amendEntry(clinA, patient.id, original.id, {
        reason: 'Clarified severity after chart review',
        payload: {
          substance: 'Aspirin',
          reaction: 'Anaphylaxis',
          severity: 'SEVERE',
        },
      }),
      dossier.voidEntry(clinA, patient.id, original.id, {
        reason: 'Entered on wrong chart',
      }),
    ]);

    const fulfilled = [amendRes, voidRes].filter((r) => r.status === 'fulfilled');
    const rejected = [amendRes, voidRes].filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const loserErr = rejected[0]?.status === 'rejected' ? rejected[0].reason : null;
    expect(
      isDomainError(loserErr) &&
        loserErr.code === 'TERMINAL_STATE_CONFLICT' &&
        loserErr.statusCode === 409,
    ).toBe(true);

    const allEntries = await repos.entries.listByPatient(patient.id);
    if (voidRes.status === 'fulfilled') {
      // Void won: only the single VOIDED original exists, zero orphaned amendments
      expect(allEntries).toHaveLength(1);
      expect(allEntries[0]?.id).toBe(original.id);
      expect(allEntries[0]?.status).toBe('VOIDED');
    } else if (amendRes.status === 'fulfilled') {
      // Amend won: original is SUPERSEDED pointing to the single ACTIVE amendment, zero orphans
      expect(allEntries).toHaveLength(2);
      const persistedOriginal = allEntries.find((e) => e.id === original.id);
      expect(persistedOriginal?.status).toBe('SUPERSEDED');
      expect(persistedOriginal?.supersededByEntryId).toBe(amendRes.value.id);
      const activeEntries = allEntries.filter((e) => e.status === 'ACTIVE');
      expect(activeEntries).toHaveLength(1);
      expect(activeEntries[0]?.id).toBe(amendRes.value.id);
    }

    // Also test void-first ordering explicitly (void queued before amend)
    const secondOriginal = await dossier.createEntry(clinA, patient.id, {
      category: 'ALLERGY',
      payload: {
        substance: 'Codeine',
        reaction: 'Nausea',
        severity: 'MILD',
      },
    });

    const [voidFirstRes, amendSecondRes] = await Promise.allSettled([
      dossier.voidEntry(clinA, patient.id, secondOriginal.id, {
        reason: 'Duplicate allergy record',
      }),
      dossier.amendEntry(clinA, patient.id, secondOriginal.id, {
        reason: 'Late concurrent amend after void',
        payload: {
          substance: 'Codeine',
          reaction: 'Rash',
          severity: 'MODERATE',
        },
      }),
    ]);

    expect(voidFirstRes.status).toBe('fulfilled');
    expect(amendSecondRes.status).toBe('rejected');
    const secondErr =
      amendSecondRes.status === 'rejected' ? amendSecondRes.reason : null;
    expect(
      isDomainError(secondErr) &&
        secondErr.code === 'TERMINAL_STATE_CONFLICT' &&
        secondErr.statusCode === 409,
    ).toBe(true);

    // Zero orphaned superseding entries for secondOriginal
    const entriesForSecond = (await repos.entries.listByPatient(patient.id)).filter(
      (e) => e.id === secondOriginal.id || e.supersedesEntryId === secondOriginal.id,
    );
    expect(entriesForSecond).toHaveLength(1);
    expect(entriesForSecond[0]?.status).toBe('VOIDED');
  });
});
