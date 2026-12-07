import { WEB_BASE_URL } from "../constants/constants";
import StorageService from "../storage/storageService";

/**
 * Single-tenant organization settings for Form Governance and the AI
 * assistant, read from forms-flow-api GET /organization-settings. Multi-tenant
 * keeps them on the admin tenant record (tenantData) instead, so nothing is
 * read there.
 *
 * Read after every online sign-in and kept in localStorage; logout and tenant
 * switch clear localStorage, so they are cleared too. Never read yet counts
 * as the server's defaults: both features on, no privacy notice.
 */
export interface OrganizationSettings {
  governedContent: { enabled: boolean };
  aiAssistant: {
    submissionAssistant: boolean;
    submitterChat: boolean;
    privacyNotice: string;
  };
  /** When the settings were last read from the server (ms since epoch). */
  fetchedAt: number;
}

type Listener = (settings: OrganizationSettings | null) => void;

const SETTINGS_KEY = "ff_organization_settings";
const SETTINGS_URL = () => `${WEB_BASE_URL}/organization-settings`;

const isMultiTenant = (): boolean => {
  const value = (window as any)._env_?.REACT_APP_MULTI_TENANCY_ENABLED;
  return value === true || value === "true";
};

const fromResponse = (body: any): OrganizationSettings => {
  const assistant = body?.aiAssistant ?? {};
  return {
    governedContent: { enabled: body?.governedContent?.enabled !== false },
    aiAssistant: {
      submissionAssistant: assistant.submissionAssistant !== false,
      submitterChat: assistant.submitterChat === true,
      privacyNotice:
        typeof assistant.privacyNotice === "string" ? assistant.privacyNotice : "",
    },
    fetchedAt: Date.now(),
  };
};

const sameValues = (a: OrganizationSettings | null, b: OrganizationSettings) =>
  !!a &&
  JSON.stringify({ ...a, fetchedAt: 0 }) === JSON.stringify({ ...b, fetchedAt: 0 });

class OrganizationSettingsService {
  private static readonly listeners = new Set<Listener>();
  private static pending: Promise<OrganizationSettings | null> | null = null;

  /** The last settings read from the server, or null if never read. */
  public static get(): OrganizationSettings | null {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      return raw ? (JSON.parse(raw) as OrganizationSettings) : null;
    } catch {
      return null;
    }
  }

  /**
   * Reads the settings from the server and keeps them (single-tenant only).
   * On a network error the kept copy stays. Calls that start while one is
   * running share it.
   */
  public static refresh(token?: string): Promise<OrganizationSettings | null> {
    if (isMultiTenant()) return Promise.resolve(null);
    this.pending ??= this.fetchSettings(token).finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  /** Keeps settings the caller already has, e.g. the answer of a save. */
  public static store(body: unknown): void {
    if (!isMultiTenant()) this.save(fromResponse(body));
  }

  /** Calls listener when the settings change; returns unsubscribe. */
  public static subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private static async fetchSettings(
    token?: string
  ): Promise<OrganizationSettings | null> {
    const signedIn = () => StorageService.get(StorageService.User.AUTH_TOKEN);
    const hadSession = !!signedIn();
    const bearer = token || signedIn();
    try {
      const response = await fetch(SETTINGS_URL(), {
        headers: bearer ? { Authorization: `Bearer ${bearer}` } : {},
        cache: "no-store",
      });
      if (!response.ok) return this.get();
      const body = await response.json();
      // Logout while the request ran: the answer is not kept.
      if (hadSession && !signedIn()) return null;
      const settings = fromResponse(body);
      this.save(settings);
      return settings;
    } catch {
      return this.get();
    }
  }

  private static save(settings: OrganizationSettings): void {
    const before = this.get();
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Storage blocked: the defaults apply.
    }
    if (!sameValues(before, settings)) {
      this.listeners.forEach((listener) => listener(settings));
    }
  }
}

export default OrganizationSettingsService;
