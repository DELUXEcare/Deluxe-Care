import type {
  AdminOverviewData,
  CallbackRequest,
  CaseItem,
  CaseMessage,
  CaseStatus,
  CaseUrgency,
  GateStatus,
  PublicInfo,
  User,
} from '../types';

export interface RequestTokens {
  gateToken: string | null;
  authToken: string | null;
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {},
  tokens?: RequestTokens
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (tokens?.gateToken) {
    headers.set('X-Site-Gate', tokens.gateToken);
  }
  if (tokens?.authToken) {
    headers.set('Authorization', `Bearer ${tokens.authToken}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Request failed with status ${response.status}`;
    const err = new Error(message) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  return data as T;
}

export const api = {
  getGateStatus(): Promise<GateStatus> {
    return apiFetch<GateStatus>('/api/gate/status');
  },

  initializeSetup(payload: {
    sitePassword: string;
    adminPassword: string;
    adminPhone: string;
  }): Promise<{ gateToken: string; token: string | null; user: User | null }> {
    return apiFetch('/api/setup/initialize', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  verifySiteGate(password: string): Promise<{ gateToken: string }> {
    return apiFetch('/api/gate/verify', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  getPublicInfo(gateToken: string): Promise<PublicInfo> {
    return apiFetch('/api/public/info', {}, { gateToken, authToken: null });
  },

  submitCallback(
    gateToken: string,
    payload: { name: string; phone: string; email: string; summary: string }
  ): Promise<{ id: string; message: string }> {
    return apiFetch(
      '/api/callbacks',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { gateToken, authToken: null }
    );
  },

  signupClient(
    gateToken: string,
    payload: { fullName: string; email: string; phone: string; password: string }
  ): Promise<{ token: string; user: User }> {
    return apiFetch(
      '/api/auth/signup',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { gateToken, authToken: null }
    );
  },

  login(
    gateToken: string,
    payload: { email: string; password: string }
  ): Promise<{ token: string; user: User }> {
    return apiFetch(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      { gateToken, authToken: null }
    );
  },

  adminLogin(payload: { email: string; password: string }): Promise<{
    token: string;
    gateToken: string | null;
    user: User;
    publicInfo: PublicInfo;
  }> {
    return apiFetch('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAdminPublicInfo(authToken: string): Promise<PublicInfo> {
    return apiFetch('/api/admin/public-info', {}, { gateToken: null, authToken });
  },

  getAdminOverview(authToken: string): Promise<AdminOverviewData> {
    return apiFetch('/api/admin/overview', {}, { gateToken: null, authToken });
  },

  getMe(tokens: RequestTokens): Promise<{ user: User }> {
    return apiFetch('/api/auth/me', {}, tokens);
  },

  listCases(tokens: RequestTokens): Promise<{ cases: CaseItem[] }> {
    return apiFetch('/api/cases', {}, tokens);
  },

  createCase(
    tokens: RequestTokens,
    payload: {
      title: string;
      category: string;
      urgency: CaseUrgency;
      callbackPhone: string;
      description: string;
      desiredOutcome: string;
    }
  ): Promise<{ caseItem: CaseItem }> {
    return apiFetch(
      '/api/cases',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      tokens
    );
  },

  getCaseDetail(
    tokens: RequestTokens,
    caseId: string
  ): Promise<{ caseItem: CaseItem; messages: CaseMessage[] }> {
    return apiFetch(`/api/cases/${encodeURIComponent(caseId)}`, {}, tokens);
  },

  getCaseMessages(
    tokens: RequestTokens,
    caseId: string
  ): Promise<{ messages: CaseMessage[] }> {
    return apiFetch(`/api/cases/${encodeURIComponent(caseId)}/messages`, {}, tokens);
  },

  sendCaseMessage(
    tokens: RequestTokens,
    caseId: string,
    body: string
  ): Promise<{ message: CaseMessage }> {
    return apiFetch(
      `/api/cases/${encodeURIComponent(caseId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ body }),
      },
      tokens
    );
  },

  updateAdminCase(
    tokens: RequestTokens,
    caseId: string,
    payload: { status: CaseStatus; teamNote: string }
  ): Promise<{ caseItem: CaseItem }> {
    return apiFetch(
      `/api/admin/cases/${encodeURIComponent(caseId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      tokens
    );
  },

  listCallbacks(tokens: RequestTokens): Promise<{ callbacks: CallbackRequest[] }> {
    return apiFetch('/api/admin/callbacks', {}, tokens);
  },

  updateCallbackStatus(
    tokens: RequestTokens,
    id: string,
    status: 'Pending' | 'Contacted' | 'Closed'
  ): Promise<{ id: string; status: string }> {
    return apiFetch(
      `/api/admin/callbacks/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
      tokens
    );
  },

  changeSitePassword(
    tokens: RequestTokens,
    payload: { currentAdminPassword: string; newSitePassword: string }
  ): Promise<{ message: string; gateToken: string }> {
    return apiFetch(
      '/api/admin/site-password',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      tokens
    );
  },

  changeAdminPassword(
    tokens: RequestTokens,
    payload: { currentPassword: string; newPassword: string }
  ): Promise<{ message: string }> {
    return apiFetch(
      '/api/admin/admin-password',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      tokens
    );
  },

  updateHotline(
    tokens: RequestTokens,
    payload: { hotlinePhone: string; hotlineHours: string; supportEmail: string }
  ): Promise<{ hotlinePhone: string; hotlineHours: string; supportEmail: string }> {
    return apiFetch(
      '/api/admin/hotline',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      tokens
    );
  },
};
