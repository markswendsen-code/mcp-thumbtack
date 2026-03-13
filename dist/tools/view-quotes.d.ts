export interface ViewQuotesParams {
    status?: "pending" | "active" | "completed" | "archived" | "all";
}
export interface Quote {
    id: string;
    providerName: string;
    providerUrl: string | null;
    serviceType: string;
    status: string;
    price: string | null;
    message: string | null;
    date: string | null;
    expiresAt: string | null;
    providerRating: number | null;
    providerReviewCount: number | null;
    providerImageUrl: string | null;
    unread: boolean;
}
export interface ViewQuotesResult {
    quotes: Quote[];
    totalCount: number;
    requiresLogin: boolean;
    message: string;
}
export declare function viewQuotes(params: ViewQuotesParams): Promise<ViewQuotesResult>;
