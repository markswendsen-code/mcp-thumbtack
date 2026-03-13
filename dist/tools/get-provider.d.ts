export interface GetProviderParams {
    provider_id?: string;
    provider_url?: string;
}
export interface Review {
    author: string;
    rating: number;
    date: string;
    text: string;
    serviceType: string | null;
}
export interface ProviderDetails {
    id: string;
    name: string;
    url: string;
    profileImageUrl: string | null;
    coverImageUrl: string | null;
    rating: number | null;
    reviewCount: number | null;
    description: string;
    location: string | null;
    yearsInBusiness: number | null;
    employees: string | null;
    verified: boolean;
    backgroundChecked: boolean;
    licenseInfo: string | null;
    insuranceInfo: string | null;
    services: string[];
    specialties: string[];
    hireCount: number | null;
    responseTime: string | null;
    priceRange: string | null;
    reviews: Review[];
    contact: {
        phone: string | null;
        website: string | null;
    };
    socialLinks: Record<string, string>;
}
export declare function getProvider(params: GetProviderParams): Promise<ProviderDetails>;
