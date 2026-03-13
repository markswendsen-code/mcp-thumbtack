import { BrowserContext, Page } from "playwright";
export declare class BrowserManager {
    private browser;
    private context;
    private page;
    init(): Promise<void>;
    getPage(): Promise<Page>;
    getContext(): BrowserContext | null;
    close(): Promise<void>;
    isLoggedIn(): Promise<boolean>;
}
export declare function getBrowserManager(): BrowserManager;
