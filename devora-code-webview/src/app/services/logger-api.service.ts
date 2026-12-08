import type { LoggerApi, LogMeta } from '@/core/api';
import { inject, Injectable } from '@angular/core';
import type { SendLogCommand } from '@devora-code/api/logger';
import { VsCodeBridge } from './vscode-bridge';

/**
 * Logger-Implementation im Webview.
 * Sendet Logs per Command-Pattern an den Extension-Host,
 * der sie in ~/devora-code-logs/devora-code.log schreibt.
 */
@Injectable()
export class LoggerVsCode implements LoggerApi {
  private readonly vscodeBridge = inject(VsCodeBridge);

  private send(
    level: SendLogCommand['payload']['level'],
    message: string,
    context?: string,
    meta?: LogMeta,
  ): void {
    const command: SendLogCommand = {
      id: crypto.randomUUID(),
      type: 'logger:send-log',
      payload: { level, message, context, meta },
    };

    this.vscodeBridge.request<void>(command).subscribe({
      error: () => {
        // Silent fail — Logger darf nicht den Betrieb stören
      },
    });
  }

  debug(message: string, context?: string, meta?: LogMeta): void {
    this.send('debug', message, context, meta);
  }

  info(message: string, context?: string, meta?: LogMeta): void {
    this.send('info', message, context, meta);
  }

  warn(message: string, context?: string, meta?: LogMeta): void {
    this.send('warn', message, context, meta);
  }

  error(message: string, context?: string, meta?: LogMeta): void {
    this.send('error', message, context, meta);
  }
}
