import type {
  AmendEntryInput,
  AuditChainVerificationResult,
  AuditEvent,
  ClinicalCategory,
  ClinicalEntry,
  CreateEntryInput,
  CreatePatientInput,
  EntryStatus,
  LoginInput,
  Patient,
  SessionUser,
  VoidEntryInput,
} from '../contracts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface ErrorEnvelope {
  error?: {
    code?: unknown;
    message?: unknown;
  };
}

export interface ListAuditResponse {
  events: AuditEvent[];
  chainValid: boolean;
  verification: AuditChainVerificationResult;
}

export interface AmendEntryResponse {
  entry: ClinicalEntry;
  supersededEntry: ClinicalEntry | null;
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      credentials: 'include',
      headers,
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach clinical server. Please try again.');
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const body = await parseJsonSafe(response);

  if (!response.ok) {
    const envelope = (body && typeof body === 'object' ? body : null) as ErrorEnvelope | null;
    const code =
      typeof envelope?.error?.code === 'string' && envelope.error.code.length > 0
        ? envelope.error.code
        : `HTTP_${response.status}`;
    const message =
      typeof envelope?.error?.message === 'string' && envelope.error.message.length > 0
        ? envelope.error.message
        : `Request failed with status ${response.status}`;
    throw new ApiError(response.status, code, message);
  }

  return body as T;
}

export const api = {
  async getMe(): Promise<SessionUser> {
    const data = await request<{ user: SessionUser }>('/api/auth/me', {
      method: 'GET',
    });
    return data.user;
  },

  async login(input: LoginInput): Promise<SessionUser> {
    const data = await request<{ user: SessionUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return data.user;
  },

  async logout(): Promise<void> {
    await request<void>('/api/auth/logout', {
      method: 'POST',
    });
  },

  async listPatients(): Promise<Patient[]> {
    const data = await request<{ patients: Patient[] }>('/api/patients', {
      method: 'GET',
    });
    return data.patients;
  },

  async createPatient(input: CreatePatientInput): Promise<Patient> {
    const data = await request<{ patient: Patient }>('/api/patients', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return data.patient;
  },

  async getPatient(patientId: string): Promise<Patient> {
    const data = await request<{ patient: Patient }>(
      `/api/patients/${encodeURIComponent(patientId)}`,
      { method: 'GET' },
    );
    return data.patient;
  },

  async listEntries(
    patientId: string,
    filter?: { category?: ClinicalCategory; status?: EntryStatus },
  ): Promise<ClinicalEntry[]> {
    const params = new URLSearchParams();
    if (filter?.category) {
      params.set('category', filter.category);
    }
    if (filter?.status) {
      params.set('status', filter.status);
    }
    const query = params.toString();
    const url = `/api/patients/${encodeURIComponent(patientId)}/entries${query ? `?${query}` : ''}`;
    const data = await request<{ entries: ClinicalEntry[] }>(url, {
      method: 'GET',
    });
    return data.entries;
  },

  async createEntry(patientId: string, input: CreateEntryInput): Promise<ClinicalEntry> {
    const data = await request<{ entry: ClinicalEntry }>(
      `/api/patients/${encodeURIComponent(patientId)}/entries`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    return data.entry;
  },

  async amendEntry(
    patientId: string,
    entryId: string,
    input: AmendEntryInput,
  ): Promise<AmendEntryResponse> {
    return request<AmendEntryResponse>(
      `/api/patients/${encodeURIComponent(patientId)}/entries/${encodeURIComponent(entryId)}/amend`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
  },

  async voidEntry(
    patientId: string,
    entryId: string,
    input: VoidEntryInput,
  ): Promise<ClinicalEntry> {
    const data = await request<{ entry: ClinicalEntry }>(
      `/api/patients/${encodeURIComponent(patientId)}/entries/${encodeURIComponent(entryId)}/void`,
      {
        method: 'POST',
        body: JSON.stringify(input),
      },
    );
    return data.entry;
  },

  async listAuditEvents(): Promise<ListAuditResponse> {
    return request<ListAuditResponse>('/api/audit', {
      method: 'GET',
    });
  },

  async verifyAuditChain(): Promise<AuditChainVerificationResult> {
    return request<AuditChainVerificationResult>('/api/audit/verify', {
      method: 'GET',
    });
  },
};
