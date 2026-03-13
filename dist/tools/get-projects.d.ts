export interface GetProjectsParams {
    status?: "active" | "completed" | "all";
}
export interface Project {
    id: string;
    title: string;
    providerName: string;
    providerUrl: string | null;
    providerImageUrl: string | null;
    serviceType: string;
    status: string;
    startDate: string | null;
    completedDate: string | null;
    price: string | null;
    location: string | null;
    description: string | null;
    hasReview: boolean;
    rating: number | null;
    projectUrl: string | null;
}
export interface GetProjectsResult {
    projects: Project[];
    totalCount: number;
    requiresLogin: boolean;
    message: string;
}
export declare function getProjects(params: GetProjectsParams): Promise<GetProjectsResult>;
