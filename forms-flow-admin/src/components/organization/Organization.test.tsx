import React from "react";
import { TextEncoder, TextDecoder } from "util";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import { fetchFeatureUsage } from "@formsflow/service";
import {
  fetchOrganizationSettings,
  keepOrganizationSettings,
  saveAiAssistantSettings,
} from "../../services/organizationSettings";

// react-router needs these and jsdom lacks them; set before it loads.
Object.assign(global, { TextEncoder, TextDecoder });
const { MemoryRouter } = require("react-router-dom");
const Organization = require("./index").default;

const mockFlags = { multiTenant: false, formGovernance: true };
jest.mock("../../constants", () => ({
  ...jest.requireActual("../../constants"),
  get MULTITENANCY_ENABLED() {
    return mockFlags.multiTenant;
  },
  get FORM_GOVERNANCE_ENABLED() {
    return mockFlags.formGovernance;
  },
}));

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock("react-toastify", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));

jest.mock("@formsflow/service", () => ({
  ...jest.requireActual("../../__mocks__/formsflowService.js"),
  StorageService: {
    ...jest.requireActual("../../__mocks__/formsflowService.js").StorageService,
    get: (key: string) =>
      key === "USER_ROLE"
        ? JSON.stringify(["manage_organization", "manage_governed_content"])
        : null,
  },
  SUBMISSION_FEATURE_KEY: "submission",
  fetchFeatureUsage: jest.fn(() => Promise.resolve({ used: 5, total: 100 })),
  mapUsageResponse: (data: unknown) => (data ? { used: 5 } : null),
  isAiAssistantFeatureEnabled: () => true,
}));

jest.mock("./UsageSummaryCard", () => ({
  UsageSummaryCard: () => <div data-testid="organization-usage-summary-card" />,
}));

jest.mock("./AiPermissionsSection", () => ({
  ...jest.requireActual("./AiPermissionsSection"),
  AiPermissionsSection: ({ value, onSave }: any) => (
    <div data-testid="organization-ai-permissions">
      <span data-testid="ai-assistance">{String(value.aiAssistanceEnabled)}</span>
      <button
        data-testid="ai-save"
        onClick={() =>
          onSave({
            submission_assistant: false,
            submitter_chat: true,
            privacy_notice: "Notice",
          })
        }
      />
    </div>
  ),
}));

jest.mock("./GovernedContentSettingSection", () => ({
  GovernedContentSettingSection: ({ enabled }: any) => (
    <div data-testid="organization-governed-content">{String(enabled)}</div>
  ),
}));

const mockSettings = {
  offline: {},
  governedContent: { enabled: false },
  aiAssistant: { submissionAssistant: false, submitterChat: false, privacyNotice: "" },
};
jest.mock("../../services/organizationSettings", () => ({
  ...jest.requireActual("../../services/organizationSettings"),
  fetchOrganizationSettings: jest.fn(() => Promise.resolve(mockSettings)),
  saveAiAssistantSettings: jest.fn(() => Promise.resolve(mockSettings)),
  keepOrganizationSettings: jest.fn(),
}));

const renderPage = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <Organization />
      </MemoryRouter>
    </QueryClientProvider>
  );

describe("Organization", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFlags.formGovernance = true;
  });

  it.each([[false], [true]])(
    "hides Form Governance when the env is off (multi-tenant: %s)",
    (multiTenant) => {
      mockFlags.multiTenant = multiTenant;
      mockFlags.formGovernance = false;
      renderPage();

      expect(
        screen.queryByTestId("organization-governed-content")
      ).not.toBeInTheDocument();
    }
  );

  it("single-tenant shows AI and governed content but no usage or terms", () => {
    mockFlags.multiTenant = false;
    renderPage();

    expect(
      screen.getByTestId("organization-governed-content")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("organization-ai-permissions")
    ).toBeInTheDocument();
    expect(
      screen.queryByTestId("organization-usage-summary-card")
    ).not.toBeInTheDocument();
    expect(
      screen.queryByTestId("organization-terms-toggle")
    ).not.toBeInTheDocument();
    expect(fetchFeatureUsage).not.toHaveBeenCalled();
  });

  it("multi-tenant keeps usage, AI, terms and governed content", async () => {
    mockFlags.multiTenant = true;
    renderPage();

    expect(
      await screen.findByTestId("organization-usage-summary-card")
    ).toBeInTheDocument();
    await waitFor(() => expect(fetchFeatureUsage).toHaveBeenCalled());
    expect(screen.getByTestId("organization-terms-toggle")).toBeInTheDocument();
    expect(
      screen.getByTestId("organization-ai-permissions")
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("organization-governed-content")
    ).toBeInTheDocument();
    expect(fetchOrganizationSettings).not.toHaveBeenCalled();
  });

  it("single-tenant reads AI and governance from the organization settings", async () => {
    mockFlags.multiTenant = false;
    renderPage();

    await waitFor(() =>
      expect(screen.getByTestId("organization-governed-content")).toHaveTextContent(
        "false"
      )
    );
    expect(screen.getByTestId("ai-assistance")).toHaveTextContent("false");
    expect(fetchOrganizationSettings).toHaveBeenCalled();
  });

  it("single-tenant saves AI settings to the organization settings", async () => {
    mockFlags.multiTenant = false;
    renderPage();

    fireEvent.click(screen.getByTestId("ai-save"));

    await waitFor(() =>
      expect(keepOrganizationSettings).toHaveBeenCalledWith(mockSettings)
    );
    expect(saveAiAssistantSettings).toHaveBeenCalledWith({
      submissionAssistant: false,
      submitterChat: true,
      privacyNotice: "Notice",
    });
  });
});
