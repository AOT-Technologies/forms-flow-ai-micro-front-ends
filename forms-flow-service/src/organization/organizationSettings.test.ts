// Single-tenant organization settings: Form Governance and the AI assistant.

const memoryStorage = () => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => (key in store ? store[key] : null),
    setItem: (key: string, value: string) => {
      store[key] = String(value);
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
};

(global as any).window = { _env_: { REACT_APP_WEB_BASE_URL: "http://api" } };
(global as any).localStorage = memoryStorage();
(global as any).sessionStorage = memoryStorage();

import OrganizationSettingsService from "./organizationSettings";

const answer = (body: unknown) =>
  Promise.resolve({ ok: true, json: () => Promise.resolve(body) });

const SAVED = {
  offline: { enabled: false },
  governedContent: { enabled: false },
  aiAssistant: {
    submissionAssistant: false,
    submitterChat: true,
    privacyNotice: "Chats are kept for 30 days.",
  },
};

describe("OrganizationSettingsService", () => {
  beforeEach(() => {
    (global as any).localStorage.clear();
    (global as any).sessionStorage.clear();
    (global as any).window._env_.REACT_APP_MULTI_TENANCY_ENABLED = "false";
    (global as any).fetch = jest.fn();
  });

  test("never read: nothing kept", () => {
    expect(OrganizationSettingsService.get()).toBeNull();
  });

  test("reads the settings with the user's token and keeps them", async () => {
    (global as any).fetch.mockReturnValue(answer(SAVED));

    await OrganizationSettingsService.refresh("user-token");

    expect((global as any).fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/organization-settings$/),
      expect.objectContaining({ headers: { Authorization: "Bearer user-token" } })
    );
    expect(OrganizationSettingsService.get()).toMatchObject({
      governedContent: { enabled: false },
      aiAssistant: SAVED.aiAssistant,
    });
  });

  test("an answer without the groups counts as the defaults", async () => {
    (global as any).fetch.mockReturnValue(answer({ offline: { enabled: true } }));

    await OrganizationSettingsService.refresh("t");

    expect(OrganizationSettingsService.get()).toMatchObject({
      governedContent: { enabled: true },
      aiAssistant: { submissionAssistant: true, submitterChat: false, privacyNotice: "" },
    });
  });

  test("multi-tenant reads nothing", async () => {
    (global as any).window._env_.REACT_APP_MULTI_TENANCY_ENABLED = "true";

    expect(await OrganizationSettingsService.refresh("t")).toBeNull();
    OrganizationSettingsService.store(SAVED);

    expect((global as any).fetch).not.toHaveBeenCalled();
    expect(OrganizationSettingsService.get()).toBeNull();
  });

  test("a network error or error answer keeps the last settings", async () => {
    (global as any).fetch.mockReturnValue(answer(SAVED));
    await OrganizationSettingsService.refresh("t");
    (global as any).fetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await OrganizationSettingsService.refresh("t");
    (global as any).fetch.mockResolvedValue({ ok: false });
    await OrganizationSettingsService.refresh("t");

    expect(OrganizationSettingsService.get()?.governedContent.enabled).toBe(false);
  });

  test("an answer that arrives after logout is not kept", async () => {
    (global as any).sessionStorage.setItem("AUTH_TOKEN", "user-token");
    let reply: (value: unknown) => void = () => {};
    (global as any).fetch.mockReturnValue(
      new Promise((resolve) => {
        reply = resolve;
      })
    );
    const reading = OrganizationSettingsService.refresh();

    (global as any).sessionStorage.clear();
    (global as any).localStorage.clear();
    reply(await answer(SAVED));

    expect(await reading).toBeNull();
    expect(OrganizationSettingsService.get()).toBeNull();
  });

  test("store keeps the answer of a save", () => {
    OrganizationSettingsService.store(SAVED);
    expect(OrganizationSettingsService.get()?.aiAssistant.privacyNotice).toBe(
      "Chats are kept for 30 days."
    );
  });

  test("tells listeners when a setting changes, not when it stays the same", async () => {
    const listener = jest.fn();
    const unsubscribe = OrganizationSettingsService.subscribe(listener);
    (global as any).fetch.mockReturnValue(answer(SAVED));

    await OrganizationSettingsService.refresh("t");
    await OrganizationSettingsService.refresh("t");

    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
