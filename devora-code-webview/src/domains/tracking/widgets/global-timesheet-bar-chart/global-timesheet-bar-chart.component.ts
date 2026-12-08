import { ProjectApi, TimesheetApi } from '@/core/api';
import {
  DEVORA_CODE_WIDGET,
  type DevoraCodeWidget,
  type DevoraCodeWidgetAction,
} from '@/core/widget';
import { CommonModule } from '@angular/common';
import { Component, computed, effect, inject, signal, ViewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { TimeEntry, TimesData } from '@devora-code/api/core';
import { ChartConfiguration, ChartType } from 'chart.js';
import { addMonths, differenceInSeconds, format, getDaysInMonth, subMonths } from 'date-fns';
import { BaseChartDirective, provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { forkJoin, map, of } from 'rxjs';

/** Ruhige Monochrom-Palette (Blau/Schiefer + 1 Gold-Akzent) — ideal bei Rot-Grün-Schwäche */
/** Dunkle, dezente Blau-Schiefer-Palette (Stealth Dark Mode & Rot-Grün-Schwäche) */
export const PROJECT_COLORS = [
  'rgba(71, 118, 179, 0.85)',  // 1. Muted Steel Blue (#4776b3) – Ruhiges, gedecktes Mittelblau
  'rgba(30, 58, 138, 0.90)',   // 2. Deep Navy        (#1e3a8a) – Sehr dunkles Blau (klarer Kontrast zu #1)
  'rgba(100, 116, 139, 0.85)', // 3. Slate Grey       (#64748b) – Neutrales Schiefergrau
  'rgba(14, 116, 144, 0.85)',  // 4. Deep Cyan-Teal   (#0e7490) – Gedecktes Petrolblau
  'rgba(51, 65, 85, 0.90)',    // 5. Dark Charcoal    (#334155) – Dunkles Anthrazit-Blau
  'rgba(56, 139, 253, 0.75)',  // 6. GitHub Blue      (#388bfd) – Klassisches gedämpftes Dev-Blau
  'rgba(180, 130, 40, 0.80)',  // 7. Antique Gold     (#b48228) – Dunkles, warmes Ocker-Gold
  'rgba(148, 163, 184, 0.70)', // 8. Soft Pewter      (#94a3b8) – Gedämpftes Silber-Grau
] as const;


@Component({
  selector: 'devora-code-global-timesheet-bar-chart',
  standalone: true,
  imports: [CommonModule, BaseChartDirective],
  providers: [
    provideCharts(withDefaultRegisterables()),
    {
      provide: DEVORA_CODE_WIDGET,
      useExisting: GlobalTimesheetBarChartComponent,
    },
  ],
  templateUrl: './global-timesheet-bar-chart.component.html',
})
export class GlobalTimesheetBarChartComponent implements DevoraCodeWidget {
  private readonly timesheetApi = inject(TimesheetApi);
  private readonly projectApi = inject(ProjectApi);
  private readonly currentDate = signal(new Date());

  @ViewChild(BaseChartDirective) chart?: BaseChartDirective;

  readonly actions: DevoraCodeWidgetAction[] = [
    { key: '[Bookings]: previous', icon: 'devora-code-icon-chevron_left' },
    { key: '[Bookings]: next', icon: 'devora-code-icon-chevron_right' },
    { key: '[Bookings]: reload', icon: 'devora-code-icon-refresh' },
  ];

  readonly title = 'Alle Projektzeiten';

  actionDispatched({ key }: DevoraCodeWidgetAction): void {
    if (key === '[Bookings]: previous') {
      this.currentDate.set(subMonths(this.currentDate(), 1));
    } else if (key === '[Bookings]: next') {
      this.currentDate.set(addMonths(this.currentDate(), 1));
    }
  }

  reload(): void {
    this.projectsResource.reload();
    this.monthsResource.reload();
  }

  attached(): void {
    this.projectsResource.reload();
  }

  protected readonly currentMonthLabel = computed(() => {
    return format(this.currentDate(), 'MMMM yyyy');
  });

  // --- Alle Projekte einmal laden ---
  readonly projectsResource = rxResource({
    stream: () => this.projectApi.list(),
  });

  // --- Monatsdaten: alle Projekte parallel, mit Pfad getrennt ---
  readonly monthsResource = rxResource({
    params: () => ({
      month: format(this.currentDate(), 'yyyy-MM'),
      projects: this.projectsResource.value() ?? [],
    }),
    stream: ({ params }) => {
      if (!params.month || params.projects.length === 0) {
        return of<Record<string, TimesData>>({});
      }

      const observables = params.projects.map((project) =>
        this.timesheetApi
          .getMonth(params.month, project.timesheetStorageDir)
          .pipe(map((data) => [project.timesheetStorageDir, data] as const)),
      );

      return forkJoin(observables).pipe(map((results) => Object.fromEntries(results)));
    },
  });

  // --- Chart Daten ---
  public lineChartType: ChartType = 'bar';

  constructor() {
    effect(() => {
      this.lineChartData();

      if (this.chart) {
        this.chart.update();
      }
    });
  }

  protected readonly hoursPerDayPerProject = computed(() => {
    const daysOfMonth = getDaysInMonth(this.currentDate());
    const month = format(this.currentDate(), 'yyyy-MM');
    const projects = this.projectsResource.value() ?? [];
    const monthsMap = this.monthsResource.value() ?? {};

    return projects.map((project) => {
      const name = project.projectName;
      const projectData = monthsMap[project.timesheetStorageDir] ?? ({} as TimesData);
      const data = new Array(daysOfMonth).fill(0);

      for (let i = 1; i <= daysOfMonth; i++) {
        const dayKey = `${month}-${i.toString().padStart(2, '0')}`;
        const bookings = projectData[dayKey];
        if (!bookings) continue;

        const totalMinutesWorked = bookings.reduce<number>(
          (minutes: number, timeEntry: TimeEntry) => {
            if (!timeEntry.endAt) return minutes;

            const diffInSeconds = differenceInSeconds(timeEntry.endAt, timeEntry.startAt);
            if (diffInSeconds < 444) return minutes;

            const diffInMinutes = diffInSeconds / 60;
            const roundedMinutes = Math.round(diffInMinutes / 15) * 15;
            return minutes + roundedMinutes;
          },
          0,
        );

        data[i - 1] = Math.round((totalMinutesWorked / 60) * 100) / 100;
      }

      return { name, data };
    });
  });

  // --- Wochentags-Kürzel ---
  private readonly weekdayNames = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

  protected readonly dayLabels = computed(() => {
    const year = this.currentDate().getFullYear();
    const month = this.currentDate().getMonth();
    const days = getDaysInMonth(new Date(year, month, 1));
    return Array.from({ length: days }, (_, i) => {
      const date = new Date(year, month, i + 1);
      const weekday = this.weekdayNames[date.getDay()];
      return `${i + 1}. ${weekday}`;
    });
  });

  public lineChartData = computed((): ChartConfiguration['data'] => {
    const perProject = this.hoursPerDayPerProject();
    const labels = this.dayLabels();

    const datasets = perProject.map(({ name, data }, projectIndex) => ({
      data,
      label: name,
      backgroundColor: PROJECT_COLORS[projectIndex % PROJECT_COLORS.length],
      borderWidth: 0,      // Komplett ohne Rahmen
      borderRadius: 1,     // Nur ganz minimal abgerundete Ecken
      stack: 'all',
    }));

    return { datasets, labels };
  });


  public lineChartOptions: ChartConfiguration['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    scales: {
      x: {
        stacked: true,
        ticks: {
          callback: function (_val, index) {
            // Alle Label anzeigen, Chart kürzt automatisch bei Platzmangel
            return null; // labels kommen jetzt über `labels`
          },
          autoSkip: true,
          maxTicksLimit: 10,
          maxRotation: 0,
          minRotation: 0,
          color: 'rgba(204, 204, 204, 0.7)',
        },
        grid: {
          display: false,
        },
      },
      y: {
        stacked: true,
        beginAtZero: true,
        border: {
          display: false,
        },
        grid: { color: 'rgba(255, 255, 255, 0.06)' }, // Hauchzarte horizontale Linien
        ticks: { color: 'rgba(204, 204, 204, 0.7)' },
      },
    },
    plugins: {
      legend: {
        labels: {
          color: 'rgba(204, 204, 204, 0.85)',
          usePointStyle: true,
          boxWidth: 20,
          boxHeight: 10,
          borderRadius: 1,
          padding: 16
        },
      },
      tooltip: {
        mode: 'index',
        intersect: false,
        callbacks: {
          title: (items) => `Tag ${items[0].label}`,
        },
      },
    },

  };
}
