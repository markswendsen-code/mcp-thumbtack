import { getBrowserManager } from "../browser.js";
import { loadSession, saveSession } from "../session.js";
export async function hireProvider(params) {
    const manager = getBrowserManager();
    await manager.init();
    const page = await manager.getPage();
    const context = manager.getContext();
    const sessionLoaded = await loadSession(page, context);
    if (!sessionLoaded) {
        return {
            success: false,
            message: "Authentication required. Please log in to Thumbtack first.",
            projectId: null,
            providerName: null,
            requiresLogin: true,
            nextSteps: [
                "Visit https://www.thumbtack.com/login to sign in",
                "Once logged in, navigate to your inbox to find the quote",
                "Click 'Hire' on the provider's quote",
            ],
        };
    }
    // Navigate to the inbox/quote thread
    await page.goto("https://www.thumbtack.com/inbox", {
        waitUntil: "domcontentloaded",
        timeout: 30000,
    });
    await page.waitForTimeout(2000);
    // Check if redirected to login
    const currentUrl = page.url();
    if (currentUrl.includes("/login") || currentUrl.includes("/signup")) {
        return {
            success: false,
            message: "Authentication required. Your session may have expired.",
            projectId: null,
            providerName: null,
            requiresLogin: true,
            nextSteps: [
                "Visit https://www.thumbtack.com/login to sign in again",
                "Then retry hiring the provider",
            ],
        };
    }
    // Try to find and click on the specific quote/conversation
    let providerName = null;
    let foundQuote = false;
    // Look for the quote with matching ID
    try {
        const quoteSelectors = [
            `[data-quote-id="${params.quote_id}"]`,
            `[data-id="${params.quote_id}"]`,
            `a[href*="${params.quote_id}"]`,
            `a[href*="${params.provider_id}"]`,
        ];
        for (const selector of quoteSelectors) {
            try {
                const el = await page.$(selector);
                if (el) {
                    await el.click();
                    foundQuote = true;
                    await page.waitForTimeout(2000);
                    break;
                }
            }
            catch {
                continue;
            }
        }
        if (!foundQuote) {
            // Try navigating directly to the conversation
            await page.goto(`https://www.thumbtack.com/inbox/${params.quote_id}`, { waitUntil: "domcontentloaded", timeout: 15000 });
            await page.waitForTimeout(2000);
        }
    }
    catch {
        // Navigation may have worked partially
    }
    // Get provider name from current page context
    providerName = await page.evaluate(() => {
        return (document.querySelector('[data-test="pro-name"], h1, h2')?.textContent?.trim() || null);
    });
    // Find and click the "Hire" button
    try {
        const hireButtonSelectors = [
            'button[data-test="hire-button"]',
            'button:has-text("Hire")',
            'button:has-text("Hire this pro")',
            'button:has-text("Mark as hired")',
            '[class*="HireButton"]',
            'a[data-test="hire-cta"]',
        ];
        let hireClicked = false;
        for (const selector of hireButtonSelectors) {
            try {
                const btn = await page.$(selector);
                if (btn) {
                    await btn.click();
                    hireClicked = true;
                    await page.waitForTimeout(2000);
                    break;
                }
            }
            catch {
                continue;
            }
        }
        if (!hireClicked) {
            return {
                success: false,
                message: "Could not find the 'Hire' button. The quote may have already been acted upon or the page structure has changed.",
                projectId: null,
                providerName,
                requiresLogin: false,
                nextSteps: [
                    "Visit https://www.thumbtack.com/inbox to find your quotes manually",
                    "Look for the provider's quote and click 'Hire' directly",
                ],
            };
        }
        // Handle confirmation dialog if it appears
        await page.waitForTimeout(1000);
        try {
            const confirmBtn = await page.$('button[data-test="confirm-hire"], button:has-text("Confirm"), button:has-text("Yes, hire")');
            if (confirmBtn) {
                await confirmBtn.click();
                await page.waitForTimeout(2000);
            }
        }
        catch {
            // No confirmation dialog
        }
        // Check for success state
        const result = await page.evaluate(() => {
            const successEl = document.querySelector('[data-test="hire-success"], [class*="HireSuccess"], [class*="HiredBadge"]');
            const bodyText = document.body.textContent || "";
            const isSuccess = !!successEl ||
                bodyText.toLowerCase().includes("you hired") ||
                bodyText.toLowerCase().includes("hired!") ||
                bodyText.toLowerCase().includes("project created");
            const projectIdEl = document.querySelector("[data-project-id]");
            const projectId = projectIdEl?.getAttribute("data-project-id") || null;
            // Extract next steps / success message
            const nextStepsEls = document.querySelectorAll('[class*="NextStep"], [data-test="next-step"]');
            const nextSteps = [];
            nextStepsEls.forEach((el) => {
                const text = el.textContent?.trim();
                if (text)
                    nextSteps.push(text);
            });
            return { isSuccess, projectId, nextSteps };
        });
        await saveSession(page, context).catch(() => { });
        if (result.isSuccess) {
            return {
                success: true,
                message: `Successfully hired ${providerName || "the provider"}! A project has been created.`,
                projectId: result.projectId,
                providerName,
                requiresLogin: false,
                nextSteps: result.nextSteps.length > 0
                    ? result.nextSteps
                    : [
                        "Communicate with your provider through the Thumbtack inbox",
                        "Agree on project details, timeline, and payment",
                        "Leave a review after the project is complete",
                    ],
            };
        }
        else {
            return {
                success: false,
                message: "Hire action was attempted but confirmation could not be verified. Please check your Thumbtack account.",
                projectId: null,
                providerName,
                requiresLogin: false,
                nextSteps: [
                    "Visit https://www.thumbtack.com/projects to check if the project was created",
                ],
            };
        }
    }
    catch (error) {
        const err = error;
        return {
            success: false,
            message: `Error during hire process: ${err.message}`,
            projectId: null,
            providerName,
            requiresLogin: false,
            nextSteps: [
                "Try again or visit https://www.thumbtack.com/inbox to hire manually",
            ],
        };
    }
}
