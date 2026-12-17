import { DecimalPipe } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { AnalyticsService } from '../../core/analytics.service';

@Component({ selector: 'app-overview', imports: [DecimalPipe], templateUrl: './overview.html', styleUrl: './overview.scss' })
export class OverviewPage implements OnInit {
  readonly analytics = inject(AnalyticsService);

  async ngOnInit() { const site = await this.analytics.loadSites(); if (site) await this.refresh(); }
  async selectSite(event: Event) { const site = this.analytics.sites().find((item) => item.siteId === (event.target as HTMLSelectElement).value); if (site) { this.analytics.selectedSite.set(site); this.analytics.connectLive(site.siteId); await this.refresh(); } }
  async refresh() { const end = Date.now(); const start = new Date(); start.setHours(0, 0, 0, 0); const site = this.analytics.selectedSite(); if (site) { const fromUtc = start.getTime(); await this.analytics.loadDashboard(site.siteId, fromUtc, end); void this.analytics.loadComparisons(site.siteId, fromUtc, end); } }
  get dwell() { const minutes = this.analytics.dashboard().dwellMinutes; return `${Math.floor(minutes / 60).toString().padStart(2, '0')}h ${Math.round(minutes % 60)}m`; }
  get totalGender() { return this.analytics.dashboard().male + this.analytics.dashboard().female; }
  get malePercent() { return this.totalGender ? Math.round(this.analytics.dashboard().male / this.totalGender * 100) : 0; }
  get femalePercent() { return this.totalGender ? 100 - this.malePercent : 0; }
  get donutBackground() { return `conic-gradient(#4775ef 0 ${this.malePercent}%, #f1a8b1 ${this.malePercent}% 100%)`; }
  get hasOccupancyData() { return this.analytics.dashboard().occupancySeries.some((value) => value > 0); }
  get footfallComparison() { return this.formatComparison(this.analytics.comparisons().footfallPercent); }
  get dwellComparison() { return this.formatComparison(this.analytics.comparisons().dwellPercent); }
  get maleTimelinePath() { return this.timelinePath(this.analytics.dashboard().demographicSeries.map((item) => item.male)); }
  get femaleTimelinePath() { return this.timelinePath(this.analytics.dashboard().demographicSeries.map((item) => item.female)); }
  get linePath() { const values = this.analytics.dashboard().occupancySeries; if (!values.length) return 'M0 180 L700 180'; const max = Math.max(...values, 1); return values.map((value, index) => `${index ? 'L' : 'M'}${index / Math.max(values.length - 1, 1) * 700} ${190 - value / max * 170}`).join(' '); }
  get chartPath() { return `${this.linePath} V210 H0Z`; }
  private formatComparison(value: number | null) { return value === null ? 'No comparison data' : `${value >= 0 ? '↗' : '↘'} ${Math.abs(value).toFixed(1)}% vs yesterday`; }
  private timelinePath(values: number[]) { if (!values.length) return 'M0 92 L320 92'; const max = Math.max(...values, 1); return values.map((value, index) => `${index ? 'L' : 'M'}${index / Math.max(values.length - 1, 1) * 320} ${92 - value / max * 80}`).join(' '); }
}
