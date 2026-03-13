import { getBrowserManager } from "../browser.js";
import { loadSession, saveSession } from "../session.js";
export async function requestQuote(params) {
    const manager = getBrowserManager();
    await manager.init();
    const page = await manager.getPage();
    const context = manager.getContext();
    const sessionLoaded = await loadSession(page, context);
    // Navigate to provider profile
    const providerUrl = `https://www.thumbtack.com/pro/${params.provider_id}`;
    await page.goto(providerUrl, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
    });
    await page.waitForTimeout(2000);
    // Check for auth wall
    const requiresLogin = await page.evaluate(() => {
        const loginModal = document.querySelector('[data-test="login-modal"], [class*="AuthModal"], [class*="LoginWall"]');
        const loginPage = window.location.href.includes("/login") ||
            window.location.href.includes("/signup");
        return !!loginModal || loginPage;
    });
    if (requiresLogin && !sessionLoaded) {
        return {
            success: false,
            message: "Authentication required. Please log in to Thumbtack first. Visit https://www.thumbtack.com/login to sign in, then try again.",
            quoteId: null,
            providerName: null,
            estimatedResponseTime: null,
            requiresLogin: true,
        };
    }
    // Get provider name for confirmation
    const providerName = await page.evaluate(() => {
        return document.querySelector("h1")?.textContent?.trim() || null;
    });
    // Find and click the "Get a quote" or "Contact" button
    try {
        const quoteButtonSelectors = [
            'button[data-test="contact-button"]',
            'button[data-test="get-quote-button"]',
            'a[data-test="contact-cta"]',
            'button:has-text("Get a quote")',
            'button:has-text("Contact")',
            'button:has-text("Request quote")',
            '[class*="ContactButton"]',
            '[class*="QuoteButton"]',
        ];
        let clicked = false;
        for (const selector of quoteButtonSelectors) {
            try {
                const btn = await page.$(selector);
                if (btn) {
                    await btn.click();
                    clicked = true;
                    break;
                }
            }
            catch {
                continue;
            }
        }
        if (!clicked) {
            // Try text-based approach
            await page.locator('button', { hasText: /get a quote|contact|request/i }).first().click();
        }
        await page.waitForTimeout(2000);
    }
    catch {
        return {
            success: false,
            message: "Could not find the quote request button on this provider's page. The page structure may have changed.",
            quoteId: null,
            providerName,
            estimatedResponseTime: null,
            requiresLogin: false,
        };
    }
    // Fill out the quote request form
    try {
        // Wait for form to appear
        await page.waitForSelector('textarea, input[type="text"], [class*="QuoteForm"]', { timeout: 5000 });
        // Fill description/project details
        const descriptionSelectors = [
            'textarea[data-test="description"]',
            'textarea[name="description"]',
            'textarea[placeholder*="describe"]',
            'textarea[placeholder*="project"]',
            "textarea",
        ];
        for (const selector of descriptionSelectors) {
            try {
                const textarea = await page.$(selector);
                if (textarea) {
                    await textarea.click();
                    await textarea.fill(params.description);
                    break;
                }
            }
            catch {
                continue;
            }
        }
        // Fill location if there's a location field
        const locationSelectors = [
            'input[placeholder*="ZIP"]',
            'input[placeholder*="zip"]',
            'input[name="zipCode"]',
            'input[data-test="location"]',
        ];
        for (const selector of locationSelectors) {
            try {
                const input = await page.$(selector);
                if (input) {
                    await input.click({ clickCount: 3 });
                    await input.fill(params.location);
                    break;
                }
            }
            catch {
                continue;
            }
        }
        // Fill contact info if fields are available
        if (params.contact_info.name) {
            try {
                const nameInput = await page.$('input[name="name"], input[placeholder*="name"]');
                if (nameInput) {
                    await nameInput.fill(params.contact_info.name);
                }
            }
            catch { }
        }
        if (params.contact_info.email) {
            try {
                const emailInput = await page.$('input[type="email"], input[name="email"]');
                if (emailInput) {
                    await emailInput.fill(params.contact_info.email);
                }
            }
            catch { }
        }
        if (params.contact_info.phone) {
            try {
                const phoneInput = await page.$('input[type="tel"], input[name="phone"]');
                if (phoneInput) {
                    await phoneInput.fill(params.contact_info.phone);
                }
            }
            catch { }
        }
        // Look for submit button
        const submitSelectors = [
            'button[type="submit"]',
            'button[data-test="submit-quote"]',
            'button:has-text("Send request")',
            'button:has-text("Submit")',
            'button:has-text("Send")',
        ];
        let submitted = false;
        for (const selector of submitSelectors) {
            try {
                const btn = await page.$(selector);
                if (btn) {
                    await btn.click();
                    submitted = true;
                    break;
                }
            }
            catch {
                continue;
            }
        }
        if (!submitted) {
            return {
                success: false,
                message: "Form was filled but could not find submit button. The form may require additional steps.",
                quoteId: null,
                providerName,
                estimatedResponseTime: null,
                requiresLogin: false,
            };
        }
        // Wait for confirmation
        await page.waitForTimeout(3000);
        // Check for success confirmation
        const confirmationResult = await page.evaluate(() => {
            const successEl = document.querySelector('[data-test="quote-sent"], [class*="SuccessMessage"], [class*="Confirmation"]');
            const successText = document.body.textContent || "";
            const isSuccess = !!successEl ||
                successText.includes("request sent") ||
                successText.includes("quote sent") ||
                successText.includes("message sent") ||
                successText.toLowerCase().includes("we'll notify");
            const quoteIdEl = document.querySelector("[data-quote-id]");
            const quoteId = quoteIdEl?.getAttribute("data-quote-id") || null;
            const responseTimeEl = document.querySelector('[class*="ResponseTime"], [data-test="response-time"]');
            const responseTime = responseTimeEl?.textContent?.trim() || null;
            return { isSuccess, quoteId, responseTime };
        });
        await saveSession(page, context).catch(() => { });
        if (confirmationResult.isSuccess) {
            return {
                success: true,
                message: `Quote request successfully sent to ${providerName || "provider"}. They will be notified and should respond soon.`,
                quoteId: confirmationResult.quoteId,
                providerName,
                estimatedResponseTime: confirmationResult.responseTime,
                requiresLogin: false,
            };
        }
        else {
            return {
                success: false,
                message: "Quote request may have been submitted but confirmation could not be verified. Check your Thumbtack inbox.",
                quoteId: null,
                providerName,
                estimatedResponseTime: null,
                requiresLogin: false,
            };
        }
    }
    catch (error) {
        const err = error;
        return {
            success: false,
            message: `Error during quote request process: ${err.message}`,
            quoteId: null,
            providerName,
            estimatedResponseTime: null,
            requiresLogin: false,
        };
    }
}
