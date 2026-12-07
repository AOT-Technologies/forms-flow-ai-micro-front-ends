import * as formsflowService from "@formsflow/service";
import API from "../../endpoints";

// Organization settings (FFF-3): the offline switches on Manage -> Organization.
export interface OfflineSettings {
  /** Allowed on this installation (env key on the server). */
  available: boolean;
  enabled: boolean;
  autoSyncAvailable: boolean;
  autoSync: boolean;
}

export interface GovernedContentSettings {
  enabled: boolean;
}

export interface AiAssistantSettings {
  submissionAssistant: boolean;
  submitterChat: boolean;
  privacyNotice: string;
}

/** governedContent and aiAssistant come back on single-tenant only. */
export interface OrganizationSettings {
  offline: OfflineSettings;
  governedContent?: GovernedContentSettings;
  aiAssistant?: AiAssistantSettings;
}

export const organizationSettingsQueryKey = (tenantKey: string) => [
  "organization-settings",
  tenantKey,
];

export const fetchOrganizationSettings = (): Promise<OrganizationSettings> =>
  formsflowService.RequestService.httpGETRequest(API.ORGANIZATION_SETTINGS).then(
    (res: any) => res.data
  );

const save = (change: Record<string, unknown>): Promise<OrganizationSettings> =>
  formsflowService.RequestService.httpPUTRequest(API.ORGANIZATION_SETTINGS, change).then(
    (res: any) => res.data
  );

/** Changes one or both offline switches; resolves with the switches as saved. */
export const saveOfflineSettings = (change: {
  enabled?: boolean;
  autoSync?: boolean;
}): Promise<OrganizationSettings> => save({ offline: change });

/** Single-tenant only; multi-tenant saves this on the admin tenant record. */
export const saveGovernedContentSetting = (
  enabled: boolean
): Promise<OrganizationSettings> => save({ governedContent: { enabled } });

/** Single-tenant only; multi-tenant saves these on the admin tenant record. */
export const saveAiAssistantSettings = (
  change: Partial<AiAssistantSettings>
): Promise<OrganizationSettings> => save({ aiAssistant: change });

/**
 * Hands a saved answer to the shared copy the other apps read, so this browser
 * follows it at once. (Optional: an older @formsflow/service has none.)
 */
export const keepOrganizationSettings = (saved: OrganizationSettings): void => {
  (formsflowService as any).OrganizationSettingsService?.store?.(saved);
};
