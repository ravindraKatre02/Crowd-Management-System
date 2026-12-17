import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AnalyticsService, Entry } from '../../core/analytics.service';

@Component({ selector: 'app-entries', imports: [FormsModule], templateUrl: './entries.html', styleUrl: './entries.scss' })
export class EntriesPage implements OnInit {
  readonly analytics = inject(AnalyticsService);
  query = '';
  page = 1;
  readonly pageSize = 50;

  async ngOnInit() { if (!this.analytics.selectedSite()) await this.analytics.loadSites(); await this.reload(); }
  get filtered(): Entry[] { return this.analytics.entries().filter((entry) => entry.name.toLowerCase().includes(this.query.toLowerCase())); }
  async reload() { const site = this.analytics.selectedSite(); if (!site) return; const end = Date.now(); const start = new Date(); start.setHours(0, 0, 0, 0); await this.analytics.loadEntries(site.siteId, start.getTime(), end, this.page, this.pageSize); }
  async next() { this.page++; await this.reload(); }
  async previous() { if (this.page > 1) { this.page--; await this.reload(); } }
}
