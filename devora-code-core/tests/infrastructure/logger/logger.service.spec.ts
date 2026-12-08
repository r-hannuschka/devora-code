import { test } from "@/support";
import { afterEach, describe, expect, vi } from "vitest";

/**
 * LoggerService testet das Schreiben und Anhängen der Log-Datei
 * über workspace.fs.
 * - info/debug/warn/error: delegieren an public log() mit korrektem Level
 * - Fire-and-forget: kein await nötig, Promise muss vor Assert warten
 */
describe("LoggerService", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.LOG_FILE_PATH;
  });

  // ========================================================================
  // Grundfunktionalitaet
  // ========================================================================

  test("sollte log-Eintrag an die Log-Datei schreiben", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.info("Test-Nachricht");
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    expect(logContent).toContain("info");
    expect(logContent).toContain("Test-Nachricht");
  });

  test("sollte debug-Level korrekt schreiben", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.debug("Debug-Nachricht");
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    expect(logContent).toContain("debug");
    expect(logContent).toContain("Debug-Nachricht");
  });

  test("sollte warn-Level korrekt schreiben", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.warn("Warn-Nachricht");
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    expect(logContent).toContain("warn");
    expect(logContent).toContain("Warn-Nachricht");
  });

  test("sollte error-Level korrekt schreiben", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.error("Error-Nachricht");
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    expect(logContent).toContain("error");
    expect(logContent).toContain("Error-Nachricht");
  });

  // ========================================================================
  // Context-Unterstuertzung
  // ========================================================================

  test("sollte context-Label vor der Nachricht einfuegen", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.info("Mit-Context", "MeinContext");
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    expect(logContent).toContain("[MeinContext]");
    expect(logContent).toContain("Mit-Context");
  });

  // ========================================================================
  // Meta-Unterstützung (3. Parameter)
  // ========================================================================

  test("sollte meta-Daten als JSON-Struktur mitschreiben", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.error("pathDoesNotExist", "Timesheet:Command:GetMonthHandler", { path: "/tmp/fehlt" });
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    const entry = JSON.parse(logContent?.trim() ?? "");
    expect(entry.message).toBe("[Timesheet:Command:GetMonthHandler] pathDoesNotExist");
    expect(entry.meta).toEqual({ path: "/tmp/fehlt" });
  });

  test("sollte leeres meta-Objekt nicht ins Log schreiben", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.info("Ohne-Meta-Daten", undefined, {});
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    const entry = JSON.parse(logContent?.trim() ?? "");
    expect(entry.meta).toBeUndefined();
  });

  test("sollte meta in allen Levels durchreichen", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.debug("debugNachricht", undefined, { count: 1 });
    loggerService.warn("warnNachricht", undefined, { uri: "file:///x" });
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    const entries = (logContent ?? "").trim().split("\n").map((line) => JSON.parse(line));
    expect(entries[0]?.meta).toEqual({ count: 1 });
    expect(entries[1]?.meta).toEqual({ uri: "file:///x" });
  });

  // ========================================================================
  // Edge Cases
  // ========================================================================

  test("sollte mehrere Eintraege anhaengen", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.info("Erster");
    await new Promise((r) => setTimeout(r, 50));

    loggerService.error("Zweiter");
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    expect(logContent).toContain("Erster");
    expect(logContent).toContain("Zweiter");
  });

  test("sollte Timestamp mit ISO-Format schreiben", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    loggerService.info("Timestamp-Test");
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    const entry = JSON.parse(logContent?.trim() ?? '');
    expect(entry.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  test("sollte auch ohne Log-Datei starten (Datei existiert noch nicht)", async ({ loggerService, fs }) => {
    const logDir = "/storage/booking-data";
    process.env.LOG_FILE_PATH = logDir;
    fs.dirs.add(logDir);

    // Datei existiert noch nicht – Logger darf nicht craschen
    loggerService.info("Erste-Log");
    await new Promise((r) => setTimeout(r, 50));

    const logContent = fs.files.get(`${logDir}/devora-code.log`);
    expect(logContent).toContain("Erste-Log");
  });
});
