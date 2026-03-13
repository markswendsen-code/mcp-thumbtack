export interface RequestQuoteParams {
    provider_id: string;
    service_type: string;
    description: string;
    location: string;
    contact_info: {
        name?: string;
        email?: string;
        phone?: string;
    };
}
export interface QuoteRequestResult {
    success: boolean;
    message: string;
    quoteId: string | null;
    providerName: string | null;
    estimatedResponseTime: string | null;
    requiresLogin: boolean;
}
export declare function requestQuote(params: RequestQuoteParams): Promise<QuoteRequestResult>;
