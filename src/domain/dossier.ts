import { randomUUID } from 'node:crypto';
import type { ZodError } from 'zod';
import {
  AmendEntryInputSchema,
  ClinicalCategorySchema,
  ClinicalPayloadSchemasByCategory,
  CreateEntryInputSchema,
  CreatePatientInputSchema,
  DomainError,
  EntryStatusSchema,
  isDomainError,
  VoidEntryInputSchema,
  type AmendEntryInput,
  type AuditAction,
  type AuditResourceType,
  type ClinicalEntry,
  type CreateEntryInput,
  type CreatePatientInput,
  type DossierService,
  type ListEntriesFilter,
  type Patient,
  type Role,
  type SessionUser,
  type VoidEntryInput,
} from '../contracts';
import type { DossierServiceDeps } from './index';

const CLINICAL_STAFF_ROLES: readonly Role[] = ['ADMIN', 'CLINICIAN'];

function toSafeValidationIssues(error: ZodError): Array<{ field: string; code: string }> {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    code: issue.code,
  }));
}

export function createDossierService(deps: DossierServiceDeps): DossierService {
  const getNow = deps.now ?? (() => new Date());
  const entryLocks = new Map<string, Promise<void>>();

  async function withEntryLock<T>(
    entryId: string,
    task: () => Promise<T>,
  ): Promise<T> {
    const previous = entryLocks.get(entryId) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(
      () => current,
      () => current,
    );
    entryLocks.set(entryId, tail);

    await previous;
    try {
      return await task();
    } finally {
      release();
      if (entryLocks.get(entryId) === tail) {
        entryLocks.delete(entryId);
      }
    }
  }

  async function enforceRoleWithAudit(
    actor: SessionUser | null | undefined,
    allowedRoles: readonly Role[],
    action: AuditAction,
    resourceType: AuditResourceType,
    resourceId: string | null,
  ): Promise<SessionUser> {
    try {
      deps.auth.assertRole(actor, allowedRoles);
      return actor as SessionUser;
    } catch (err) {
      if (isDomainError(err) && err.code === 'AUTH_FORBIDDEN' && actor) {
        await deps.audit.record({
          actorId: actor.id,
          role: actor.role,
          action,
          resourceType,
          resourceId,
          outcome: 'DENIED',
        });
      }
      throw err;
    }
  }

  async function authorizePatientAccess(
    actor: SessionUser | null | undefined,
    patientId: string,
    action: AuditAction,
    resourceType: AuditResourceType,
  ): Promise<Patient> {
    if (!actor) {
      throw new DomainError('AUTH_UNAUTHENTICATED', 401, 'Authentication required');
    }

    const patient = await deps.patients.findById(patientId);

    try {
      deps.auth.assertPatientAccess(actor, patient);
    } catch (err) {
      if (isDomainError(err) && err.code === 'AUTH_FORBIDDEN') {
        await deps.audit.record({
          actorId: actor.id,
          role: actor.role,
          action,
          resourceType,
          resourceId: patientId,
          outcome: 'DENIED',
        });
      }
      throw err;
    }

    if (!patient) {
      throw new DomainError('NOT_FOUND', 404, 'Patient not found');
    }

    return patient;
  }

  async function createPatient(
    actor: SessionUser,
    input: CreatePatientInput,
  ): Promise<Patient> {
    const verifiedActor = await enforceRoleWithAudit(
      actor,
      CLINICAL_STAFF_ROLES,
      'PATIENT_CREATE',
      'PATIENT',
      null,
    );

    const parsed = CreatePatientInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new DomainError('VALIDATION_ERROR', 400, 'Invalid patient payload', {
        issues: toSafeValidationIssues(parsed.error),
      });
    }

    const existing = await deps.patients.findByMrn(parsed.data.mrn);
    if (existing) {
      throw new DomainError(
        'DUPLICATE_MRN',
        409,
        'A patient with the provided MRN already exists',
      );
    }

    const assignedSet = new Set<string>(parsed.data.assignedClinicianIds);
    if (verifiedActor.role === 'CLINICIAN') {
      assignedSet.add(verifiedActor.id);
    }

    const patient: Patient = {
      id: randomUUID(),
      fullName: parsed.data.fullName,
      dateOfBirth: parsed.data.dateOfBirth,
      mrn: parsed.data.mrn,
      assignedClinicianIds: Array.from(assignedSet),
      createdBy: verifiedActor.id,
      createdAt: getNow().toISOString(),
    };

    const created = await deps.patients.create(patient);

    await deps.audit.record({
      actorId: verifiedActor.id,
      role: verifiedActor.role,
      action: 'PATIENT_CREATE',
      resourceType: 'PATIENT',
      resourceId: created.id,
      outcome: 'SUCCESS',
    });

    return created;
  }

  async function listPatients(actor: SessionUser): Promise<Patient[]> {
    const verifiedActor = await enforceRoleWithAudit(
      actor,
      CLINICAL_STAFF_ROLES,
      'PATIENT_LIST',
      'PATIENT',
      null,
    );

    const patients =
      verifiedActor.role === 'ADMIN'
        ? await deps.patients.listAll()
        : await deps.patients.listByClinician(verifiedActor.id);

    await deps.audit.record({
      actorId: verifiedActor.id,
      role: verifiedActor.role,
      action: 'PATIENT_LIST',
      resourceType: 'PATIENT',
      resourceId: null,
      outcome: 'SUCCESS',
      metadata: { count: patients.length },
    });

    return patients;
  }

  async function getPatient(actor: SessionUser, patientId: string): Promise<Patient> {
    const patient = await authorizePatientAccess(
      actor,
      patientId,
      'PATIENT_READ',
      'PATIENT',
    );

    await deps.audit.record({
      actorId: actor.id,
      role: actor.role,
      action: 'PATIENT_READ',
      resourceType: 'PATIENT',
      resourceId: patient.id,
      outcome: 'SUCCESS',
    });

    return patient;
  }

  async function createEntry(
    actor: SessionUser,
    patientId: string,
    input: CreateEntryInput,
  ): Promise<ClinicalEntry> {
    const verifiedActor = await enforceRoleWithAudit(
      actor,
      CLINICAL_STAFF_ROLES,
      'ENTRY_CREATE',
      'CLINICAL_ENTRY',
      patientId,
    );

    const patient = await authorizePatientAccess(
      verifiedActor,
      patientId,
      'ENTRY_CREATE',
      'CLINICAL_ENTRY',
    );

    const parsed = CreateEntryInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new DomainError('VALIDATION_ERROR', 400, 'Invalid clinical entry payload', {
        issues: toSafeValidationIssues(parsed.error),
      });
    }

    const entry: ClinicalEntry = {
      id: randomUUID(),
      patientId: patient.id,
      category: parsed.data.category,
      status: 'ACTIVE',
      payload: parsed.data.payload,
      authorId: verifiedActor.id,
      createdAt: getNow().toISOString(),
      supersedesEntryId: null,
      supersededByEntryId: null,
      amendmentReason: null,
      voidedAt: null,
      voidedBy: null,
      voidReason: null,
    };

    const created = await deps.entries.create(entry);

    await deps.audit.record({
      actorId: verifiedActor.id,
      role: verifiedActor.role,
      action: 'ENTRY_CREATE',
      resourceType: 'CLINICAL_ENTRY',
      resourceId: created.id,
      outcome: 'SUCCESS',
      metadata: {
        patientId: patient.id,
        category: created.category,
      },
    });

    return created;
  }

  async function listEntries(
    actor: SessionUser,
    patientId: string,
    filter?: ListEntriesFilter,
  ): Promise<ClinicalEntry[]> {
    const patient = await authorizePatientAccess(
      actor,
      patientId,
      'ENTRY_LIST',
      'CLINICAL_ENTRY',
    );

    let validatedFilter: ListEntriesFilter | undefined;
    if (filter !== undefined) {
      validatedFilter = {};
      if (filter.category !== undefined) {
        const parsedCategory = ClinicalCategorySchema.safeParse(filter.category);
        if (!parsedCategory.success) {
          throw new DomainError('VALIDATION_ERROR', 400, 'Invalid clinical entry category filter', {
            issues: toSafeValidationIssues(parsedCategory.error),
          });
        }
        validatedFilter.category = parsedCategory.data;
      }
      if (filter.status !== undefined) {
        const parsedStatus = EntryStatusSchema.safeParse(filter.status);
        if (!parsedStatus.success) {
          throw new DomainError('VALIDATION_ERROR', 400, 'Invalid clinical entry status filter', {
            issues: toSafeValidationIssues(parsedStatus.error),
          });
        }
        validatedFilter.status = parsedStatus.data;
      }
    }

    const entries = await deps.entries.listByPatient(patient.id, validatedFilter);

    await deps.audit.record({
      actorId: actor.id,
      role: actor.role,
      action: 'ENTRY_LIST',
      resourceType: 'CLINICAL_ENTRY',
      resourceId: patient.id,
      outcome: 'SUCCESS',
      metadata: {
        count: entries.length,
        ...(validatedFilter?.category ? { category: validatedFilter.category } : {}),
        ...(validatedFilter?.status ? { status: validatedFilter.status } : {}),
      },
    });

    return entries;
  }

  async function amendEntry(
    actor: SessionUser,
    patientId: string,
    entryId: string,
    input: AmendEntryInput,
  ): Promise<ClinicalEntry> {
    const verifiedActor = await enforceRoleWithAudit(
      actor,
      CLINICAL_STAFF_ROLES,
      'ENTRY_AMEND',
      'CLINICAL_ENTRY',
      entryId,
    );

    const patient = await authorizePatientAccess(
      verifiedActor,
      patientId,
      'ENTRY_AMEND',
      'CLINICAL_ENTRY',
    );

    return withEntryLock(entryId, async () => {
      const existing = await deps.entries.findById(entryId);
      if (!existing || existing.patientId !== patient.id) {
        throw new DomainError('NOT_FOUND', 404, 'Clinical entry not found');
      }

      if (existing.status !== 'ACTIVE') {
        throw new DomainError(
          'TERMINAL_STATE_CONFLICT',
          409,
          'Cannot amend a clinical entry in a terminal state',
        );
      }

      const parsedBase = AmendEntryInputSchema.safeParse(input);
      if (!parsedBase.success) {
        throw new DomainError('VALIDATION_ERROR', 400, 'Invalid amendment payload', {
          issues: toSafeValidationIssues(parsedBase.error),
        });
      }

      const categorySchema = ClinicalPayloadSchemasByCategory[existing.category];
      const parsedCategoryPayload = categorySchema.safeParse(input.payload);
      if (!parsedCategoryPayload.success) {
        throw new DomainError(
          'VALIDATION_ERROR',
          400,
          'Amendment payload does not match entry category',
          {
            issues: toSafeValidationIssues(parsedCategoryPayload.error),
          },
        );
      }

      const amendedEntry: ClinicalEntry = {
        id: randomUUID(),
        patientId: patient.id,
        category: existing.category,
        status: 'ACTIVE',
        payload: parsedCategoryPayload.data,
        authorId: verifiedActor.id,
        createdAt: getNow().toISOString(),
        supersedesEntryId: existing.id,
        supersededByEntryId: null,
        amendmentReason: parsedBase.data.reason,
        voidedAt: null,
        voidedBy: null,
        voidReason: null,
      };

      // Create the superseding entry first so foreign keys to superseded_by_entry_id remain valid
      const created = await deps.entries.create(amendedEntry);
      await deps.entries.markSuperseded(existing.id, created.id);

      await deps.audit.record({
        actorId: verifiedActor.id,
        role: verifiedActor.role,
        action: 'ENTRY_AMEND',
        resourceType: 'CLINICAL_ENTRY',
        resourceId: created.id,
        outcome: 'SUCCESS',
        metadata: {
          patientId: patient.id,
          supersedesEntryId: existing.id,
          category: created.category,
        },
      });

      return created;
    });
  }

  async function voidEntry(
    actor: SessionUser,
    patientId: string,
    entryId: string,
    input: VoidEntryInput,
  ): Promise<ClinicalEntry> {
    const verifiedActor = await enforceRoleWithAudit(
      actor,
      CLINICAL_STAFF_ROLES,
      'ENTRY_VOID',
      'CLINICAL_ENTRY',
      entryId,
    );

    const patient = await authorizePatientAccess(
      verifiedActor,
      patientId,
      'ENTRY_VOID',
      'CLINICAL_ENTRY',
    );

    return withEntryLock(entryId, async () => {
      const existing = await deps.entries.findById(entryId);
      if (!existing || existing.patientId !== patient.id) {
        throw new DomainError('NOT_FOUND', 404, 'Clinical entry not found');
      }

      if (existing.status !== 'ACTIVE') {
        throw new DomainError(
          'TERMINAL_STATE_CONFLICT',
          409,
          'Cannot void a clinical entry in a terminal state',
        );
      }

      const parsed = VoidEntryInputSchema.safeParse(input);
      if (!parsed.success) {
        throw new DomainError('VALIDATION_ERROR', 400, 'Invalid void payload', {
          issues: toSafeValidationIssues(parsed.error),
        });
      }

      const voided = await deps.entries.markVoided(
        existing.id,
        verifiedActor.id,
        getNow().toISOString(),
        parsed.data.reason,
      );

      await deps.audit.record({
        actorId: verifiedActor.id,
        role: verifiedActor.role,
        action: 'ENTRY_VOID',
        resourceType: 'CLINICAL_ENTRY',
        resourceId: voided.id,
        outcome: 'SUCCESS',
        metadata: {
          patientId: patient.id,
          category: voided.category,
        },
      });

      return voided;
    });
  }

  return {
    createPatient,
    listPatients,
    getPatient,
    createEntry,
    listEntries,
    amendEntry,
    voidEntry,
  };
}
