import { Page, BrowserContext } from "playwright";
export declare function saveSession(page: Page, context: BrowserContext): Promise<void>;
export declare function loadSession(page: Page, context: BrowserContext): Promise<boolean>;
export declare function clearSession(): Promise<void>;
export declare function sessionExists(): Promise<boolean>;
