export interface SearchServicesParams {
    service_type: string;
    location?: string;
    zip_code?: string;
    date?: string;
    num_people?: number;
}
export interface ServiceProvider {
    id: string;
    name: string;
    url: string;
    rating: number | null;
    reviewCount: number | null;
    description: string;
    priceRange: string | null;
    verified: boolean;
    responseTime: string | null;
    hireCount: number | null;
    location: string | null;
    profileImageUrl: string | null;
}
export interface SearchResult {
    query: string;
    location: string;
    providers: ServiceProvider[];
    totalFound: number;
}
export declare function searchServices(params: SearchServicesParams): Promise<SearchResult>;
