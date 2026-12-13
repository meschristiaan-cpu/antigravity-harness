// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AuditChainVerificationResult,
  AuditEvent,
  ClinicalEntry,
  Patient,
  SessionUser,
} from '../../src/contracts';
import { App } from '../../src/client/App';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: status === 204 ? undefined : { 'content-type': 'application/json' },
  });
}

function errorResponse(status: number, code: string, message: string): Response {
  return jsonResponse({ error: { code, message } }, status);
}

const CLINICIAN_USER: SessionUser = {
  id: 'user-clin-1',
  email: 'clinician@clinic.local',
  fullName: 'Dr. Marcus Webb',
  role: 'CLINICIAN',
};

const ADMIN_USER: SessionUser = {
  id: 'user-admin-1',
  email: 'admin@clinic.local',
  fullName: 'Dr. Elena Vance',
  role: 'ADMIN',
};

const PATIENT_A: Patient = {
  id: 'pat-1',
  fullName: 'Jordan Avery',
  dateOfBirth: '1984-05-14',
  mrn: 'MRN-1001',
  assignedClinicianIds: ['user-clin-1'],
  createdBy: 'user-clin-1',
  createdAt: '2026-01-10T09:00:00.000Z',
};

const PATIENT_B: Patient = {
  id: 'pat-2',
  fullName: 'Maya Lin',
  dateOfBirth: '1991-08-22',
  mrn: 'MRN-2048',
  assignedClinicianIds: ['user-clin-1'],
  createdBy: 'user-clin-1',
  createdAt: '2026-01-11T10:30:00.000Z',
};

function setInitialPath(path: string): void {
  window.history.replaceState(null, '', path);
}

describe('AegisMD Clinical Medical Dossier UI', () => {
  beforeEach(() => {
    setInitialPath('/');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('redirects unauthenticated users to /login, displays login errors, and signs in clinician', async () => {
    setInitialPath('/patients');

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/auth/me' && method === 'GET') {
        return errorResponse(401, 'AUTH_UNAUTHENTICATED', 'Authentication required');
      }
      if (url === '/api/auth/login' && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          email?: string;
          password?: string;
        };
        if (body.password === 'WrongPass!') {
          return errorResponse(401, 'AUTH_INVALID_CREDENTIALS', 'Invalid credentials');
        }
        return jsonResponse({ user: CLINICIAN_USER }, 200);
      }
      if (url === '/api/patients' && method === 'GET') {
        return jsonResponse({ patients: [PATIENT_A] }, 200);
      }
      if (url === '/api/auth/logout' && method === 'POST') {
        return jsonResponse(null, 204);
      }
      return errorResponse(404, 'NOT_FOUND', `Unhandled mock route: ${method} ${url}`);
    });

    render(<App />);

    // Redirects to /login and renders LoginView without flashing roster
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /aegismd clinical portal/i })).toBeInTheDocument();
    });
    expect(window.location.pathname).toBe('/login');
    expect(screen.queryByText('Jordan Avery')).not.toBeInTheDocument();

    // Invalid credentials show accessible error alert
    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'clinician@clinic.local' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'WrongPass!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/invalid email or password/i);
    });

    // Valid sign-in redirects to /patients and displays clinician header without Admin Audit link
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'ClinicianPass123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /patient roster/i })).toBeInTheDocument();
      expect(screen.getByText('Jordan Avery')).toBeInTheDocument();
    });
    expect(window.location.pathname).toBe('/patients');
    expect(screen.getByText('Dr. Marcus Webb')).toBeInTheDocument();
    expect(screen.getByText('CLINICIAN')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /audit log/i })).not.toBeInTheDocument();

    // Sign Out redirects cleanly to /login
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /aegismd clinical portal/i })).toBeInTheDocument();
    });
    expect(window.location.pathname).toBe('/login');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/logout',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
  });

  it('supports Patient Roster search, Register Patient creation, and 409 duplicate MRN error display', async () => {
    setInitialPath('/patients');
    const roster: Patient[] = [PATIENT_A];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/auth/me' && method === 'GET') {
        return jsonResponse({ user: CLINICIAN_USER }, 200);
      }
      if (url === '/api/patients' && method === 'GET') {
        return jsonResponse({ patients: roster }, 200);
      }
      if (url === '/api/patients' && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          fullName: string;
          dateOfBirth: string;
          mrn: string;
        };
        if (roster.some((p) => p.mrn === body.mrn)) {
          return errorResponse(409, 'DUPLICATE_MRN', 'Patient with this MRN already exists');
        }
        const created: Patient = {
          id: 'pat-2',
          fullName: body.fullName,
          dateOfBirth: body.dateOfBirth,
          mrn: body.mrn,
          assignedClinicianIds: [CLINICIAN_USER.id],
          createdBy: CLINICIAN_USER.id,
          createdAt: '2026-02-01T12:00:00.000Z',
        };
        roster.push(created);
        return jsonResponse({ patient: created }, 201);
      }
      return errorResponse(404, 'NOT_FOUND', `Unhandled mock route: ${method} ${url}`);
    });

    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('Jordan Avery')).toBeInTheDocument();
    });

    // Open Register Patient modal and trigger 409 duplicate MRN
    fireEvent.click(screen.getByRole('button', { name: /register patient/i }));
    const dialog = screen.getByRole('dialog', { name: /register new patient/i });

    fireEvent.change(within(dialog).getByLabelText(/full name/i), {
      target: { value: 'Duplicate Patient' },
    });
    fireEvent.change(within(dialog).getByLabelText(/date of birth/i), {
      target: { value: '1990-04-12' },
    });
    fireEvent.change(within(dialog).getByLabelText(/^mrn$/i), {
      target: { value: 'MRN-1001' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /register patient/i }));

    await waitFor(() => {
      expect(within(dialog).getByRole('alert')).toHaveTextContent(/already exists/i);
    });

    // Submit with unique MRN -> patient added to roster
    fireEvent.change(within(dialog).getByLabelText(/full name/i), {
      target: { value: PATIENT_B.fullName },
    });
    fireEvent.change(within(dialog).getByLabelText(/date of birth/i), {
      target: { value: PATIENT_B.dateOfBirth },
    });
    fireEvent.change(within(dialog).getByLabelText(/^mrn$/i), {
      target: { value: PATIENT_B.mrn },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: /register patient/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Maya Lin')).toBeInTheDocument();
    expect(screen.getByText('MRN-2048')).toBeInTheDocument();

    // Filter roster by MRN search
    const searchInput = screen.getByLabelText(/search patients by name or mrn/i);
    fireEvent.change(searchInput, { target: { value: 'MRN-2048' } });

    expect(screen.getByText('Maya Lin')).toBeInTheDocument();
    expect(screen.queryByText('Jordan Avery')).not.toBeInTheDocument();

    // Clear search -> both visible again
    fireEvent.change(searchInput, { target: { value: '' } });
    expect(screen.getByText('Jordan Avery')).toBeInTheDocument();
    expect(screen.getByText('Maya Lin')).toBeInTheDocument();
  });

  it('handles Patient Dossier category filtering, Add, Amend (SUPERSEDED + ACTIVE), and Void (VOIDED + disabled buttons)', async () => {
    setInitialPath('/patients/pat-1');

    let entries: ClinicalEntry[] = [
      {
        id: 'entry-diag-1',
        patientId: 'pat-1',
        category: 'DIAGNOSIS',
        status: 'ACTIVE',
        payload: {
          code: 'I10',
          description: 'Essential hypertension',
          severity: 'MODERATE',
          notes: 'Initial visit reading.',
        },
        authorId: 'user-clin-1',
        createdAt: '2026-02-01T10:00:00.000Z',
        supersedesEntryId: null,
        supersededByEntryId: null,
        amendmentReason: null,
        voidedAt: null,
        voidedBy: null,
        voidReason: null,
      },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString();
      const method = init?.method ?? 'GET';

      if (url === '/api/auth/me' && method === 'GET') {
        return jsonResponse({ user: CLINICIAN_USER }, 200);
      }
      if (url === '/api/patients/pat-1' && method === 'GET') {
        return jsonResponse({ patient: PATIENT_A }, 200);
      }
      if (url.startsWith('/api/patients/pat-1/entries') && method === 'GET') {
        const parsed = new URL(url, 'http://127.0.0.1');
        const category = parsed.searchParams.get('category');
        const filtered = category ? entries.filter((e) => e.category === category) : entries;
        return jsonResponse({ entries: filtered }, 200);
      }
      if (url === '/api/patients/pat-1/entries' && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          category: ClinicalEntry['category'];
          payload: ClinicalEntry['payload'];
        };
        const created: ClinicalEntry = {
          id: 'entry-allergy-1',
          patientId: 'pat-1',
          category: body.category,
          status: 'ACTIVE',
          payload: body.payload,
          authorId: CLINICIAN_USER.id,
          createdAt: '2026-02-02T11:00:00.000Z',
          supersedesEntryId: null,
          supersededByEntryId: null,
          amendmentReason: null,
          voidedAt: null,
          voidedBy: null,
          voidReason: null,
        };
        entries = [...entries, created];
        return jsonResponse({ entry: created }, 201);
      }
      if (url === '/api/patients/pat-1/entries/entry-diag-1/amend' && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          reason: string;
          payload: ClinicalEntry['payload'];
        };
        const amended: ClinicalEntry = {
          id: 'entry-diag-2',
          patientId: 'pat-1',
          category: 'DIAGNOSIS',
          status: 'ACTIVE',
          payload: body.payload,
          authorId: CLINICIAN_USER.id,
          createdAt: '2026-02-03T09:00:00.000Z',
          supersedesEntryId: 'entry-diag-1',
          supersededByEntryId: null,
          amendmentReason: body.reason,
          voidedAt: null,
          voidedBy: null,
          voidReason: null,
        };
        entries = entries.map((e) =>
          e.id === 'entry-diag-1'
            ? { ...e, status: 'SUPERSEDED', supersededByEntryId: amended.id }
            : e,
        );
        entries = [...entries, amended];
        return jsonResponse(
          {
            entry: amended,
            supersededEntry: entries.find((e) => e.id === 'entry-diag-1') ?? null,
          },
          201,
        );
      }
      if (url === '/api/patients/pat-1/entries/entry-allergy-1/void' && method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as { reason: string };
        let voided: ClinicalEntry | undefined;
        entries = entries.map((e) => {
          if (e.id === 'entry-allergy-1') {
            voided = {
              ...e,
              status: 'VOIDED',
              voidedAt: '2026-02-04T15:30:00.000Z',
              voidedBy: CLINICIAN_USER.id,
              voidReason: body.reason,
            };
            return voided;
          }
          return e;
        });
        return jsonResponse({ entry: voided }, 200);
      }
      return errorResponse(404, 'NOT_FOUND', `Unhandled mock route: ${method} ${url}`);
    });

    render(<App />);

    // Patient summary & initial diagnosis render
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Jordan Avery' })).toBeInTheDocument();
      expect(screen.getByText('Essential hypertension')).toBeInTheDocument();
    });
    expect(screen.getByText('MRN-1001')).toBeInTheDocument();

    // Add an ALLERGY entry
    fireEvent.click(screen.getByRole('button', { name: /add clinical entry/i }));
    const addDialog = screen.getByRole('dialog', { name: /add clinical entry/i });

    fireEvent.change(within(addDialog).getByLabelText(/clinical category/i), {
      target: { value: 'ALLERGY' },
    });
    fireEvent.change(within(addDialog).getByLabelText(/substance/i), {
      target: { value: 'Penicillin' },
    });
    fireEvent.change(within(addDialog).getByLabelText(/reaction/i), {
      target: { value: 'Generalized rash' },
    });
    fireEvent.change(within(addDialog).getByLabelText(/severity/i), {
      target: { value: 'SEVERE' },
    });
    fireEvent.click(within(addDialog).getByRole('button', { name: /save clinical entry/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Penicillin')).toBeInTheDocument();

    // Filter by Allergies tab -> only allergy shown
    fireEvent.click(screen.getByRole('tab', { name: 'Allergies' }));
    await waitFor(() => {
      expect(screen.queryByText('Essential hypertension')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Penicillin')).toBeInTheDocument();

    // Switch back to All tab
    fireEvent.click(screen.getByRole('tab', { name: 'All' }));
    await waitFor(() => {
      expect(screen.getByText('Essential hypertension')).toBeInTheDocument();
    });

    // Amend the diagnosis entry
    const diagCard = screen.getByRole('article', { name: 'DIAGNOSIS entry (ACTIVE)' });
    fireEvent.click(within(diagCard).getByRole('button', { name: 'Amend' }));

    const amendDialog = screen.getByRole('dialog', { name: /amend diagnosis entry/i });
    fireEvent.change(within(amendDialog).getByLabelText(/amendment reason/i), {
      target: { value: 'Escalated after ambulatory BP monitoring' },
    });
    fireEvent.change(within(amendDialog).getByLabelText(/diagnosis description/i), {
      target: { value: 'Essential hypertension, stage 2' },
    });
    fireEvent.click(within(amendDialog).getByRole('button', { name: /confirm amendment/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const supersededCard = screen.getByRole('article', { name: 'DIAGNOSIS entry (SUPERSEDED)' });
    expect(within(supersededCard).getByText('SUPERSEDED')).toBeInTheDocument();
    expect(within(supersededCard).getByRole('button', { name: 'Amend' })).toBeDisabled();
    expect(within(supersededCard).getByRole('button', { name: 'Void' })).toBeDisabled();

    const activeAmendedCard = screen.getByRole('article', { name: 'DIAGNOSIS entry (ACTIVE)' });
    expect(within(activeAmendedCard).getByText('ACTIVE')).toBeInTheDocument();
    expect(
      within(activeAmendedCard).getByText('Essential hypertension, stage 2'),
    ).toBeInTheDocument();
    expect(
      within(activeAmendedCard).getByText(/escalated after ambulatory bp monitoring/i),
    ).toBeInTheDocument();

    // Void the allergy entry
    const allergyCard = screen.getByRole('article', { name: 'ALLERGY entry (ACTIVE)' });
    fireEvent.click(within(allergyCard).getByRole('button', { name: 'Void' }));

    const voidDialog = screen.getByRole('dialog', { name: /void allergy entry/i });
    fireEvent.change(within(voidDialog).getByLabelText(/void reason/i), {
      target: { value: 'Entered in error; negative allergy skin test' },
    });
    fireEvent.click(within(voidDialog).getByRole('button', { name: /confirm void/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const voidedCard = screen.getByRole('article', { name: 'ALLERGY entry (VOIDED)' });
    expect(within(voidedCard).getByText('VOIDED')).toBeInTheDocument();
    expect(
      within(voidedCard).getByText(/entered in error; negative allergy skin test/i),
    ).toBeInTheDocument();
    expect(within(voidedCard).getByRole('button', { name: 'Amend' })).toBeDisabled();
    expect(within(voidedCard).getByRole('button', { name: 'Void' })).toBeDisabled();
  });

  it('renders 403 restricted states with zero PHI for non-admin /audit and unassigned patient dossier', async () => {
    setInitialPath('/audit');

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === '/api/auth/me') {
        return jsonResponse({ user: CLINICIAN_USER }, 200);
      }
      if (url === '/api/audit' || url === '/api/audit/verify') {
        return errorResponse(403, 'AUTH_FORBIDDEN', 'Administrator role required');
      }
      if (url === '/api/patients/unassigned-patient-id') {
        return errorResponse(403, 'AUTH_FORBIDDEN', 'Access denied');
      }
      return errorResponse(404, 'NOT_FOUND', `Unhandled mock route: ${url}`);
    });

    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', {
          name: /403 — access restricted \(administrator role required\)/i,
        }),
      ).toBeInTheDocument();
    });
    unmount();

    // Now visit unassigned patient URL directly
    setInitialPath('/patients/unassigned-patient-id');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /access restricted \(403\)/i })).toBeInTheDocument();
    });
    expect(screen.queryByText('Samira Chen')).not.toBeInTheDocument();
    expect(screen.queryByText('MRN-1002')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /back to roster/i })).toBeInTheDocument();
  });

  it('renders ADMIN Audit Log viewer with hash-chain verification status and zero PHI', async () => {
    setInitialPath('/audit');

    const auditEvents: AuditEvent[] = [
      {
        id: 'evt-1',
        sequence: 1,
        actorId: 'user-clin-1',
        role: 'CLINICIAN',
        action: 'AUTH_LOGIN',
        resourceType: 'AUTH',
        resourceId: 'user-clin-1',
        outcome: 'SUCCESS',
        timestamp: '2026-02-01T08:00:00.000Z',
        prevHash: '0'.repeat(64),
        entryHash: 'a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890',
      },
      {
        id: 'evt-2',
        sequence: 2,
        actorId: 'user-clin-1',
        role: 'CLINICIAN',
        action: 'AUTH_DENIED',
        resourceType: 'PATIENT',
        resourceId: 'pat-99',
        outcome: 'DENIED',
        timestamp: '2026-02-01T08:05:00.000Z',
        prevHash: 'a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890a1b2c3d4e5f67890',
        entryHash: 'f9e8d7c6b5a43210f9e8d7c6b5a43210f9e8d7c6b5a43210f9e8d7c6b5a43210',
      },
    ];

    const verification: AuditChainVerificationResult = {
      valid: true,
      checkedCount: 2,
    };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString();

      if (url === '/api/auth/me') {
        return jsonResponse({ user: ADMIN_USER }, 200);
      }
      if (url === '/api/audit') {
        return jsonResponse({ events: auditEvents, chainValid: true, verification }, 200);
      }
      if (url === '/api/audit/verify') {
        return jsonResponse(verification, 200);
      }
      return errorResponse(404, 'NOT_FOUND', `Unhandled mock route: ${url}`);
    });

    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /security & clinical audit trail/i }),
      ).toBeInTheDocument();
      expect(screen.getAllByText('Chain Verified').length).toBeGreaterThanOrEqual(1);
    });

    // Admin sees Audit Log nav link
    expect(screen.getByRole('link', { name: /audit log/i })).toHaveAttribute('aria-current', 'page');

    // Hash-chain verified status shown
    expect(screen.getByText(/all 2 sequential audit entries verified/i)).toBeInTheDocument();

    // Events rendered in table with outcomes and truncated hashes, zero PHI
    expect(screen.getByText('AUTH_LOGIN')).toBeInTheDocument();
    expect(screen.getByText('AUTH_DENIED')).toBeInTheDocument();
    expect(screen.getByText('SUCCESS')).toBeInTheDocument();
    expect(screen.getByText('DENIED')).toBeInTheDocument();
    expect(screen.getByText('a1b2c3d4e5f6...7890')).toBeInTheDocument();
    expect(screen.getByText('f9e8d7c6b5a4...3210')).toBeInTheDocument();
    expect(screen.queryByText('Jordan Avery')).not.toBeInTheDocument();
    expect(screen.queryByText('MRN-1001')).not.toBeInTheDocument();
  });
});
