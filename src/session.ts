import { Page, BrowserContext } from "playwright";
import { promises as fs } from "fs";
import * as os from "os";
import * as path from "path";

const SESSION_FILE = path.join(os.homedir(), ".thumbtack-session.json");

interface SessionData {
  cookies: Array<{
    name: string;
    value: string;
    domain: string;
    path: string;
    expires: number;
    httpOnly: boolean;
    secure: boolean;
    sameSite: "Strict" | "Lax" | "None";
  }>;
  localStorage: Record<string, string>;
  savedAt: string;
}

export async function saveSession(
  page: Page,
  context: BrowserContext
): Promise<void> {
  try {
    // Collect cookies from the browser context
    const cookies = await context.cookies();

    // Collect localStorage from thumbtack domain
    const localStorage = await page.evaluate(() => {
      const data: Record<string, string> = {};
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key) {
          const value = window.localStorage.getItem(key);
          if (value !== null) {
            data[key] = value;
          }
        }
      }
      return data;
    });

    const sessionData: SessionData = {
      cookies: cookies.map((c) => ({
        name: c.name,
        value: c.value,
        domain: c.domain,
        path: c.path,
        expires: c.expires,
        httpOnly: c.httpOnly,
        secure: c.secure,
        sameSite: (c.sameSite as "Strict" | "Lax" | "None") || "Lax",
      })),
      localStorage,
      savedAt: new Date().toISOString(),
    };

    await fs.writeFile(SESSION_FILE, JSON.stringify(sessionData, null, 2), {
      mode: 0o600,
    });
  } catch (error) {
    const err = error as Error;
    throw new Error(`Failed to save session: ${err.message}`);
  }
}

export async function loadSession(
  page: Page,
  context: BrowserContext
): Promise<boolean> {
  try {
    const raw = await fs.readFile(SESSION_FILE, "utf-8");
    const sessionData: SessionData = JSON.parse(raw);

    // Check session age - invalidate after 7 days
    const savedAt = new Date(sessionData.savedAt).getTime();
    const ageMs = Date.now() - savedAt;
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    if (ageMs > sevenDaysMs) {
      await clearSession();
      return false;
    }

    // Restore cookies
    if (sessionData.cookies && sessionData.cookies.length > 0) {
      await context.addCookies(sessionData.cookies);
    }

    // Navigate to thumbtack first so we can set localStorage
    await page.goto("https://www.thumbtack.com", {
      waitUntil: "domcontentloaded",
      timeout: 30000,
    });

    // Restore localStorage
    if (
      sessionData.localStorage &&
      Object.keys(sessionData.localStorage).length > 0
    ) {
      await page.evaluate((data: Record<string, string>) => {
        for (const [key, value] of Object.entries(data)) {
          window.localStorage.setItem(key, value);
        }
      }, sessionData.localStorage);
    }

    return true;
  } catch (error) {
    // Session file doesn't exist or is invalid
    return false;
  }
}

export async function clearSession(): Promise<void> {
  try {
    await fs.unlink(SESSION_FILE);
  } catch {
    // File may not exist, that's fine
  }
}

export async function sessionExists(): Promise<boolean> {
  try {
    await fs.access(SESSION_FILE);
    return true;
  } catch {
    return false;
  }
}
