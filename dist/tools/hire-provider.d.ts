export interface HireProviderParams {
    quote_id: string;
    provider_id: string;
}
export interface HireProviderResult {
    success: boolean;
    message: string;
    projectId: string | null;
    providerName: string | null;
    requiresLogin: boolean;
    nextSteps: string[];
}
export declare function hireProvider(params: HireProviderParams): Promise<HireProviderResult>;
