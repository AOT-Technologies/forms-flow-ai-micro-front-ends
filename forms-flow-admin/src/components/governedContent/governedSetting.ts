import * as formsflowService from "@formsflow/service";
import { FORM_GOVERNANCE_ENABLED, MULTITENANCY_ENABLED } from "../../constants";

// Whether governed content is on for the tenant (REV 4). Nothing is on unless
// REACT_APP_ENABLE_FORM_GOVERNANCE is set. Then the tenant record carries it as
// details.governed_content, off until an admin turns it on. Single-tenant
// deployments have no tenant record: the forms-flow-api organization settings
// carry it as governedContent.enabled, on until an admin turns it off.

export const GOVERNED_CONTENT_SETTING = "governed_content";

type OrganizationGovernance = {
  governedContent?: { enabled?: boolean };
} | null;

/** Tenant flags may arrive as booleans or as "true"/"false" strings. */
const isTruthyFlag = (flag: unknown): boolean =>
  flag === true || flag === "true";

/** The single-tenant settings kept by @formsflow/service (an older one has none). */
const keptOrganizationSettings = (): OrganizationGovernance =>
  (formsflowService as any).OrganizationSettingsService?.get?.() ?? null;

export const isGovernedContentOn = (
  tenantData?: Record<string, any> | null,
  organizationSettings?: OrganizationGovernance
): boolean => {
  if (!FORM_GOVERNANCE_ENABLED) return false;
  if (!MULTITENANCY_ENABLED) {
    const settings =
      organizationSettings === undefined
        ? keptOrganizationSettings()
        : organizationSettings;
    return settings?.governedContent?.enabled !== false;
  }
  const source = { ...tenantData, ...tenantData?.details };
  return isTruthyFlag(source[GOVERNED_CONTENT_SETTING]);
};

/** Reads the setting from the tenant record cached by the Organization tab and home page. */
export const readCachedGovernedContentOn = (): boolean => {
  try {
    const cached = formsflowService.StorageService.get("tenantData");
    return isGovernedContentOn(cached ? JSON.parse(cached) : null);
  } catch (error) {
    console.error("Error parsing tenantData:", error);
    return isGovernedContentOn(null);
  }
};
