import { randomUUID } from 'node:crypto';
import type {
  AuthService,
  ClinicalEntry,
  DossierService,
  Patient,
  Role,
  SessionUser,
} from '../contracts';
import type { UserRecord } from '../domain';
import type { RepositoryBundle } from './sqlite-repositories';

export interface DemoUserSpec {
  key: 'admin' | 'clinician' | 'clinician2' | 'patient';
  email: string;
  password: string;
  role: Role;
  fullName: string;
}

export const DEMO_USER_SPECS: readonly DemoUserSpec[] = [
  {
    key: 'admin',
    email: 'admin@clinic.local',
    password: 'AdminPass123!',
    role: 'ADMIN',
    fullName: 'Dr. Elena Vance',
  },
  {
    key: 'clinician',
    email: 'clinician@clinic.local',
    password: 'ClinicianPass123!',
    role: 'CLINICIAN',
    fullName: 'Dr. Marcus Webb',
  },
  {
    key: 'clinician2',
    email: 'clinician2@clinic.local',
    password: 'Clinician2Pass123!',
    role: 'CLINICIAN',
    fullName: 'Dr. Priya Nair',
  },
  {
    key: 'patient',
    email: 'patient@clinic.local',
    password: 'PatientPass123!',
    role: 'PATIENT',
    fullName: 'Jordan Avery',
  },
] as const;

export interface SeededClinicData {
  users: {
    admin: UserRecord;
    clinician: UserRecord;
    clinician2: UserRecord;
    patient: UserRecord;
  };
  patients: {
    primary: Patient;
    secondary: Patient;
  };
  entries: {
    primaryEntries: ClinicalEntry[];
    secondaryEntries: ClinicalEntry[];
  };
}

function toSessionUser(user: UserRecord): SessionUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  };
}

async function ensureUser(
  repos: RepositoryBundle,
  authService: AuthService,
  spec: DemoUserSpec,
): Promise<UserRecord> {
  const existing = await repos.users.findByEmail(spec.email);
  if (existing) {
    return existing;
  }

  const passwordHash = await authService.hashPassword(spec.password);
  return repos.users.create({
    id: randomUUID(),
    email: spec.email.toLowerCase(),
    fullName: spec.fullName,
    role: spec.role,
    passwordHash,
    createdAt: new Date().toISOString(),
  });
}

export async function seedDemoClinicData(
  repos: RepositoryBundle,
  authService: AuthService,
  dossierService: DossierService,
): Promise<SeededClinicData> {
  const userMap = new Map<DemoUserSpec['key'], UserRecord>();
  for (const spec of DEMO_USER_SPECS) {
    const user = await ensureUser(repos, authService, spec);
    userMap.set(spec.key, user);
  }

  const admin = userMap.get('admin')!;
  const clinician = userMap.get('clinician')!;
  const clinician2 = userMap.get('clinician2')!;
  const patient = userMap.get('patient')!;

  const clinicianActor = toSessionUser(clinician);
  const clinician2Actor = toSessionUser(clinician2);

  let primaryPatient = await repos.patients.findByMrn('MRN-1001');
  if (!primaryPatient) {
    primaryPatient = await dossierService.createPatient(clinicianActor, {
      fullName: 'Jordan Avery',
      dateOfBirth: '1984-05-14',
      mrn: 'MRN-1001',
      assignedClinicianIds: [clinician.id],
    });
  }

  let primaryEntries = await repos.entries.listByPatient(primaryPatient.id);
  if (primaryEntries.length === 0) {
    const diagnosisEntry = await dossierService.createEntry(
      clinicianActor,
      primaryPatient.id,
      {
        category: 'DIAGNOSIS',
        payload: {
          code: 'I10',
          description: 'Essential (primary) hypertension',
          severity: 'MODERATE',
          notes: 'Baseline elevated readings recorded over two consecutive outpatient visits.',
        },
      },
    );

    const medicationEntry = await dossierService.createEntry(
      clinicianActor,
      primaryPatient.id,
      {
        category: 'MEDICATION',
        payload: {
          name: 'Lisinopril',
          dosage: '10 mg',
          frequency: 'Once daily',
          route: 'Oral',
          notes: 'Recheck basic metabolic panel and blood pressure in 4 weeks.',
        },
      },
    );

    primaryEntries = [diagnosisEntry, medicationEntry];
  }

  let secondaryPatient = await repos.patients.findByMrn('MRN-1002');
  if (!secondaryPatient) {
    secondaryPatient = await dossierService.createPatient(clinician2Actor, {
      fullName: 'Samira Chen',
      dateOfBirth: '1979-11-03',
      mrn: 'MRN-1002',
      assignedClinicianIds: [clinician2.id],
    });
  }

  let secondaryEntries = await repos.entries.listByPatient(secondaryPatient.id);
  if (secondaryEntries.length === 0) {
    const allergyEntry = await dossierService.createEntry(
      clinician2Actor,
      secondaryPatient.id,
      {
        category: 'ALLERGY',
        payload: {
          substance: 'Penicillin',
          reaction: 'Generalized urticaria',
          severity: 'SEVERE',
          notes: 'Avoid beta-lactam antibiotics; documented from prior inpatient discharge.',
        },
      },
    );
    secondaryEntries = [allergyEntry];
  }

  return {
    users: {
      admin,
      clinician,
      clinician2,
      patient,
    },
    patients: {
      primary: primaryPatient,
      secondary: secondaryPatient,
    },
    entries: {
      primaryEntries,
      secondaryEntries,
    },
  };
}
