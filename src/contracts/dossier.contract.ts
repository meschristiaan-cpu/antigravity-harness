import { z } from 'zod';
import type { SessionUser } from './auth.contract';

export const ClinicalCategorySchema = z.enum([
  'DIAGNOSIS',
  'MEDICATION',
  'ALLERGY',
  'ENCOUNTER',
]);
export type ClinicalCategory = z.infer<typeof ClinicalCategorySchema>;

export const EntryStatusSchema = z.enum(['ACTIVE', 'SUPERSEDED', 'VOIDED']);
export type EntryStatus = z.infer<typeof EntryStatusSchema>;

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export interface Patient {
  id: string;
  fullName: string;
  dateOfBirth: string;
  mrn: string;
  assignedClinicianIds: string[];
  createdBy: string;
  createdAt: string;
}

export const CreatePatientInputSchema = z.object({
  fullName: z.string().trim().min(1).max(160),
  dateOfBirth: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'INVALID_DATE_FORMAT')
    .refine(isValidIsoDate, 'INVALID_CALENDAR_DATE'),
  mrn: z
    .string()
    .trim()
    .min(3)
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, 'INVALID_MRN_FORMAT'),
  assignedClinicianIds: z.array(z.string().trim().min(1)).optional().default([]),
});

export type CreatePatientInput = z.input<typeof CreatePatientInputSchema>;

export const DiagnosisPayloadSchema = z.object({
  code: z.string().trim().min(1).max(32),
  description: z.string().trim().min(1).max(500),
  severity: z.enum(['MILD', 'MODERATE', 'SEVERE']).optional(),
  notes: z.string().trim().max(2000).optional(),
});
export type DiagnosisPayload = z.infer<typeof DiagnosisPayloadSchema>;

export const MedicationPayloadSchema = z.object({
  name: z.string().trim().min(1).max(200),
  dosage: z.string().trim().min(1).max(100),
  frequency: z.string().trim().min(1).max(100),
  route: z.string().trim().min(1).max(64).optional(),
  notes: z.string().trim().max(2000).optional(),
});
export type MedicationPayload = z.infer<typeof MedicationPayloadSchema>;

export const AllergyPayloadSchema = z.object({
  substance: z.string().trim().min(1).max(200),
  reaction: z.string().trim().min(1).max(500),
  severity: z.enum(['MILD', 'MODERATE', 'SEVERE', 'LIFE_THREATENING']),
  notes: z.string().trim().max(2000).optional(),
});
export type AllergyPayload = z.infer<typeof AllergyPayloadSchema>;

export const EncounterPayloadSchema = z.object({
  encounterType: z.enum(['OUTPATIENT', 'INPATIENT', 'TELEHEALTH', 'EMERGENCY', 'FOLLOW_UP']),
  chiefComplaint: z.string().trim().min(1).max(500),
  assessment: z.string().trim().min(1).max(2000),
  plan: z.string().trim().max(2000).optional(),
  notes: z.string().trim().max(2000).optional(),
});
export type EncounterPayload = z.infer<typeof EncounterPayloadSchema>;

export type ClinicalPayload =
  | DiagnosisPayload
  | MedicationPayload
  | AllergyPayload
  | EncounterPayload;

export const ClinicalPayloadSchemasByCategory = {
  DIAGNOSIS: DiagnosisPayloadSchema,
  MEDICATION: MedicationPayloadSchema,
  ALLERGY: AllergyPayloadSchema,
  ENCOUNTER: EncounterPayloadSchema,
} as const;

export const CreateEntryInputSchema = z.discriminatedUnion('category', [
  z.object({ category: z.literal('DIAGNOSIS'), payload: DiagnosisPayloadSchema }),
  z.object({ category: z.literal('MEDICATION'), payload: MedicationPayloadSchema }),
  z.object({ category: z.literal('ALLERGY'), payload: AllergyPayloadSchema }),
  z.object({ category: z.literal('ENCOUNTER'), payload: EncounterPayloadSchema }),
]);
export type CreateEntryInput = z.infer<typeof CreateEntryInputSchema>;

export const AmendEntryInputSchema = z.object({
  reason: z.string().trim().min(3).max(500),
  payload: z.union([
    DiagnosisPayloadSchema,
    MedicationPayloadSchema,
    AllergyPayloadSchema,
    EncounterPayloadSchema,
  ]),
});
export type AmendEntryInput = z.infer<typeof AmendEntryInputSchema>;

export const VoidEntryInputSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});
export type VoidEntryInput = z.infer<typeof VoidEntryInputSchema>;

export interface ClinicalEntry {
  id: string;
  patientId: string;
  category: ClinicalCategory;
  status: EntryStatus;
  payload: ClinicalPayload;
  authorId: string;
  createdAt: string;
  supersedesEntryId: string | null;
  supersededByEntryId: string | null;
  amendmentReason: string | null;
  voidedAt: string | null;
  voidedBy: string | null;
  voidReason: string | null;
}

export interface ListEntriesFilter {
  category?: ClinicalCategory;
  status?: EntryStatus;
}

export interface DossierService {
  createPatient(actor: SessionUser, input: CreatePatientInput): Promise<Patient>;
  listPatients(actor: SessionUser): Promise<Patient[]>;
  getPatient(actor: SessionUser, patientId: string): Promise<Patient>;
  createEntry(
    actor: SessionUser,
    patientId: string,
    input: CreateEntryInput,
  ): Promise<ClinicalEntry>;
  listEntries(
    actor: SessionUser,
    patientId: string,
    filter?: ListEntriesFilter,
  ): Promise<ClinicalEntry[]>;
  amendEntry(
    actor: SessionUser,
    patientId: string,
    entryId: string,
    input: AmendEntryInput,
  ): Promise<ClinicalEntry>;
  voidEntry(
    actor: SessionUser,
    patientId: string,
    entryId: string,
    input: VoidEntryInput,
  ): Promise<ClinicalEntry>;
}
