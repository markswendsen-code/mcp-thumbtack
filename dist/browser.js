import { chromium } from "playwright";
const USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
export class BrowserManager {
    browser = null;
    context = null;
    page = null;
    async init() {
        if (this.browser) {
            return;
        }
        this.browser = await chromium.launch({
            headless: true,
            args: [
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-blink-features=AutomationControlled",
                "--disable-infobars",
                "--window-size=1280,800",
            ],
        });
        this.context = await this.browser.newContext({
            viewport: { width: 1280, height: 800 },
            userAgent: USER_AGENT,
            locale: "en-US",
            timezoneId: "America/New_York",
            extraHTTPHeaders: {
                "Accept-Language": "en-US,en;q=0.9",
            },
        });
        // Mask automation signals
        await this.context.addInitScript(() => {
            Object.defineProperty(navigator, "webdriver", { get: () => undefined });
        });
        this.page = await this.context.newPage();
    }
    async getPage() {
        if (!this.page || !this.browser) {
            await this.init();
        }
        return this.page;
    }
    getContext() {
        return this.context;
    }
    async close() {
        if (this.page) {
            await this.page.close().catch(() => { });
            this.page = null;
        }
        if (this.context) {
            await this.context.close().catch(() => { });
            this.context = null;
        }
        if (this.browser) {
            await this.browser.close().catch(() => { });
            this.browser = null;
        }
    }
    async isLoggedIn() {
        const page = await this.getPage();
        try {
            // Navigate to thumbtack.com and check for authenticated nav elements
            await page.goto("https://www.thumbtack.com", {
                waitUntil: "domcontentloaded",
                timeout: 30000,
            });
            // Check for user profile indicators in nav
            const loggedIn = await page.evaluate(() => {
                // Look for sign-in button absence or profile menu presence
                const signInBtn = document.querySelector('[data-test="sign-in-button"], a[href*="login"], button[data-testid="login"]');
                const profileMenu = document.querySelector('[data-test="profile-menu"], [data-testid="user-avatar"], .user-avatar');
                return !signInBtn || !!profileMenu;
            });
            return loggedIn;
        }
        catch {
            return false;
        }
    }
}
// Singleton instance
let browserManagerInstance = null;
export function getBrowserManager() {
    if (!browserManagerInstance) {
        browserManagerInstance = new BrowserManager();
    }
    return browserManagerInstance;
}
