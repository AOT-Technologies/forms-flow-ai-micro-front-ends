import {
  isAiAssistantFeatureEnabled,
  isSubmissionAssistantEnabledForTenant,
  canShowSubmissionAssistant,
  getAssistantPrivacyNotice,
} from "./aiAssistantPermissions";

const setEnv = (env: Record<string, unknown> | undefined) => {
  (window as any)._env_ = env;
};

// Single-tenant reads the organization settings kept in localStorage.
const keepOrganizationSettings = (aiAssistant: Record<string, unknown> | null) => {
  const store: Record<string, string> = aiAssistant
    ? { ff_organization_settings: JSON.stringify({ aiAssistant }) }
    : {};
  (global as any).localStorage = { getItem: (key: string) => store[key] ?? null };
};

afterEach(() => {
  delete (global as any).localStorage;
});

const BOTH_ON = {
  REACT_APP_SUBMISSION_AI_ASSISTANT_ENABLED: "true",
  REACT_APP_MULTI_TENANCY_ENABLED: "true",
};

const AI_ONLY = { REACT_APP_SUBMISSION_AI_ASSISTANT_ENABLED: "true" };

afterEach(() => setEnv(undefined));

describe("isAiAssistantFeatureEnabled", () => {
  it.each([[BOTH_ON], [AI_ONLY]])("is true when the AI flag is on (%o)", (env) => {
    setEnv(env);
    expect(isAiAssistantFeatureEnabled()).toBe(true);
  });

  it("accepts boolean env values", () => {
    setEnv({ REACT_APP_SUBMISSION_AI_ASSISTANT_ENABLED: true });
    expect(isAiAssistantFeatureEnabled()).toBe(true);
  });

  it.each([
    [{ ...BOTH_ON, REACT_APP_SUBMISSION_AI_ASSISTANT_ENABLED: "false" }],
    [{ REACT_APP_MULTI_TENANCY_ENABLED: "true" }],
    [{}],
  ])("is false when the AI flag is off or missing (%o)", (env) => {
    setEnv(env);
    expect(isAiAssistantFeatureEnabled()).toBe(false);
  });

  // The browser has no `process`, so the flags must come from window._env_ alone.
  it("ignores process.env", () => {
    process.env.REACT_APP_SUBMISSION_AI_ASSISTANT_ENABLED = "true";
    try {
      setEnv(undefined);
      expect(isAiAssistantFeatureEnabled()).toBe(false);
    } finally {
      delete process.env.REACT_APP_SUBMISSION_AI_ASSISTANT_ENABLED;
    }
  });
});

describe("isSubmissionAssistantEnabledForTenant", () => {
  describe("multi-tenant", () => {
    beforeEach(() => setEnv(BOTH_ON));

    it("reads the flag from details", () => {
      expect(
        isSubmissionAssistantEnabledForTenant({ details: { submission_assistant: true } })
      ).toBe(true);
    });

    it("falls back to the top-level flag", () => {
      expect(isSubmissionAssistantEnabledForTenant({ submission_assistant: true })).toBe(true);
    });

    it("prefers details over the top-level flag", () => {
      expect(
        isSubmissionAssistantEnabledForTenant({
          submission_assistant: true,
          details: { submission_assistant: false },
        })
      ).toBe(false);
    });

    it.each([[null], [undefined], [{}], [{ details: null }], [{ submission_assistant: false }]])(
      "is false for %o",
      (tenantData) => {
        expect(isSubmissionAssistantEnabledForTenant(tenantData as any)).toBe(false);
      }
    );
  });

  describe("single-tenant", () => {
    beforeEach(() => setEnv(AI_ONLY));

    it.each([[null], [{ details: { submission_assistant: false } }]])(
      "is true while no settings are kept, whatever the record says (%o)",
      (tenantData) => {
        keepOrganizationSettings(null);
        expect(isSubmissionAssistantEnabledForTenant(tenantData as any)).toBe(true);
      }
    );

    it("follows the organization settings", () => {
      keepOrganizationSettings({ submissionAssistant: false });
      expect(isSubmissionAssistantEnabledForTenant({ details: { submission_assistant: true } })).toBe(
        false
      );
      keepOrganizationSettings({ submissionAssistant: true });
      expect(isSubmissionAssistantEnabledForTenant(null)).toBe(true);
    });
  });
});

describe("getAssistantPrivacyNotice", () => {
  it("multi-tenant reads details.privacy_notice, trimmed", () => {
    setEnv(BOTH_ON);
    expect(getAssistantPrivacyNotice({ details: { privacy_notice: "  Kept 30 days. " } })).toBe(
      "Kept 30 days."
    );
  });

  it("single-tenant reads the organization settings", () => {
    setEnv(AI_ONLY);
    keepOrganizationSettings({ privacyNotice: "Kept 30 days." });
    expect(getAssistantPrivacyNotice({ details: { privacy_notice: "other" } })).toBe(
      "Kept 30 days."
    );
  });

  it.each([
    [BOTH_ON, { details: { privacy_notice: "   " } }],
    [BOTH_ON, { details: { privacy_notice: 5 } }],
    [BOTH_ON, null],
    [AI_ONLY, null],
  ])("is undefined when there is no notice (%o, %o)", (env, tenantData) => {
    setEnv(env);
    keepOrganizationSettings(null);
    expect(getAssistantPrivacyNotice(tenantData as any)).toBeUndefined();
  });
});

describe("canShowSubmissionAssistant", () => {
  const tenantOn = { details: { submission_assistant: true } };

  it("is true when env flags and tenant flag are on", () => {
    setEnv(BOTH_ON);
    expect(canShowSubmissionAssistant(tenantOn)).toBe(true);
  });

  it("is false when the tenant flag is off", () => {
    setEnv(BOTH_ON);
    expect(canShowSubmissionAssistant({ details: { submission_assistant: false } })).toBe(false);
  });

  it("is false when the AI flag is off", () => {
    setEnv({ ...BOTH_ON, REACT_APP_SUBMISSION_AI_ASSISTANT_ENABLED: "false" });
    expect(canShowSubmissionAssistant(tenantOn)).toBe(false);
  });

  it("follows the AI flag alone in single-tenant while no settings are kept", () => {
    setEnv(AI_ONLY);
    expect(canShowSubmissionAssistant(null)).toBe(true);
    setEnv({});
    expect(canShowSubmissionAssistant(null)).toBe(false);
  });
});
