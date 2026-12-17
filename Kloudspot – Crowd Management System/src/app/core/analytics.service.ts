import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { io, Socket } from 'socket.io-client';
import { API_BASE } from './auth.service';

export interface Site { siteId: string; name: string; timezone?: string; zones?: { zoneId: string; name: string }[]; }
export interface Entry { name: string; initials: string; gender: 'Female' | 'Male' | 'Unknown'; entry: string; exit: string; dwell: string; status: 'Inside' | 'Exited'; }
export interface Alert { title: string; detail: string; color: 'orange' | 'green'; time: string; }
export interface DashboardState { footfall: number; dwellMinutes: number; occupancy: number; male: number; female: number; occupancySeries: number[]; demographicSeries: { male: number; female: number }[]; }
export interface DashboardComparisons { footfallPercent: number | null; dwellPercent: number | null; }

const emptyDashboard: DashboardState = { footfall: 0, dwellMinutes: 0, occupancy: 0, male: 0, female: 0, occupancySeries: [], demographicSeries: [] };

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly http = inject(HttpClient);
  private socket?: Socket;
  readonly sites = signal<Site[]>([]);
  readonly selectedSite = signal<Site | null>(null);
  readonly dashboard = signal<DashboardState>(emptyDashboard);
  readonly comparisons = signal<DashboardComparisons>({ footfallPercent: null, dwellPercent: null });
  readonly alerts = signal<Alert[]>([]);
  readonly entries = signal<Entry[]>([]);
  readonly totalEntries = signal(0);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly metricErrors = signal<Record<string, string>>({});

  async loadSites() {
    this.loading.set(true);
    try {
      const sites = await firstValueFrom(this.http.get<Site[]>(`${API_BASE}/api/sites`));
      this.sites.set(sites ?? []);
      const selected = sites?.[0] ?? null;
      this.selectedSite.set(selected);
      if (selected) this.connectLive(selected.siteId);
      return selected;
    } catch (error) { this.error.set(this.message(error, 'Unable to load sites.')); return null; }
    finally { this.loading.set(false); }
  }

  async loadDashboard(siteId: string, fromUtc: number, toUtc: number) {
    this.loading.set(true); this.error.set(''); this.metricErrors.set({});
    const body = { siteId, fromUtc, toUtc };
    const load = async (metric: string, request: Promise<any>, apply: (value: any) => void) => {
      try { apply(await request); }
      catch (error) { this.metricErrors.update((errors) => ({ ...errors, [metric]: this.message(error, `${metric} is unavailable.`) })); }
    };
    await Promise.all([
      load('footfall', firstValueFrom(this.http.post<any>(`${API_BASE}/api/analytics/footfall`, body)), (value) => this.dashboard.update((state) => ({ ...state, footfall: this.number(value?.footfall ?? value?.count) }))),
      load('dwell', firstValueFrom(this.http.post<any>(`${API_BASE}/api/analytics/dwell`, body)), (value) => this.dashboard.update((state) => ({ ...state, dwellMinutes: this.number(value?.avgDwellMinutes) }))),
      load('occupancy', firstValueFrom(this.http.post<any>(`${API_BASE}/api/analytics/occupancy`, body)), (value) => { const series = this.toSeries(value); this.dashboard.update((state) => ({ ...state, occupancy: this.number(value?.currentOccupancy ?? value?.liveOccupancy ?? series.at(-1)), occupancySeries: series })); }),
      load('demographics', firstValueFrom(this.http.post<any>(`${API_BASE}/api/analytics/demographics`, body)), (value) => { const series = this.toDemographics(value); const male = series.reduce((sum, item) => sum + item.male, 0); const female = series.reduce((sum, item) => sum + item.female, 0); this.dashboard.update((state) => ({ ...state, male: this.number(value?.male ?? value?.totalMale ?? value?.maleCount, male), female: this.number(value?.female ?? value?.totalFemale ?? value?.femaleCount, female), demographicSeries: series })); }),
    ]);
    const failedMetrics = Object.keys(this.metricErrors());
    if (failedMetrics.length) this.error.set(`Some analytics are unavailable: ${failedMetrics.join(', ')}. Other metrics remain available.`);
    this.loading.set(false);
  }

  async loadEntries(siteId: string, fromUtc: number, toUtc: number, pageNumber = 1, pageSize = 50) {
    this.loading.set(true); this.error.set('');
    try {
      const response = await firstValueFrom(this.http.post<any>(`${API_BASE}/api/analytics/entry-exit`, { siteId, fromUtc, toUtc, pageNumber, pageSize }));
      const records = response?.records ?? response?.data ?? response ?? [];
      this.entries.set((records as any[]).map((record) => this.mapEntry(record)));
      this.totalEntries.set(response?.totalRecords ?? records.length);
    } catch (error) { this.error.set(this.message(error, 'Unable to load crowd entries.')); }
    finally { this.loading.set(false); }
  }

  async loadComparisons(siteId: string, fromUtc: number, toUtc: number) {
    const previousFrom = fromUtc - (toUtc - fromUtc);
    const body = (from: number, to: number) => ({ siteId, fromUtc: from, toUtc: to });
    const [footfall, dwell] = await Promise.allSettled([
      firstValueFrom(this.http.post<any>(`${API_BASE}/api/analytics/footfall`, body(previousFrom, fromUtc))),
      firstValueFrom(this.http.post<any>(`${API_BASE}/api/analytics/dwell`, body(previousFrom, fromUtc))),
    ]);
    const current = this.dashboard();
    const previousFootfall = footfall.status === 'fulfilled' ? this.number(footfall.value?.footfall ?? footfall.value?.count) : null;
    const previousDwell = dwell.status === 'fulfilled' ? this.number(dwell.value?.avgDwellMinutes) : null;
    this.comparisons.set({
      footfallPercent: previousFootfall && previousFootfall > 0 ? ((current.footfall - previousFootfall) / previousFootfall) * 100 : null,
      dwellPercent: previousDwell && previousDwell > 0 ? ((current.dwellMinutes - previousDwell) / previousDwell) * 100 : null,
    });
  }

  connectLive(siteId: string) {
    this.socket?.disconnect();
    this.socket = io(API_BASE, { transports: ['websocket'], auth: { token: localStorage.getItem('crowd_token') }, query: { siteId } });
    this.socket.on('live-occupancy', (payload: any) => { const value = this.number(payload?.occupancy ?? payload?.count ?? payload?.liveOccupancy); this.dashboard.update((state) => ({ ...state, occupancy: value, occupancySeries: [...state.occupancySeries, value].slice(-24) })); });
    this.socket.on('alert', (payload: any) => { const action = payload?.action ?? payload?.type ?? 'Activity'; const zone = payload?.zoneName ?? payload?.zone ?? 'venue'; const severity = String(payload?.severity ?? 'info').toLowerCase(); const alert: Alert = { title: `${action} at ${zone}`, detail: payload?.message ?? `A ${action.toLowerCase()} event was detected`, color: severity === 'high' || severity === 'critical' ? 'orange' : 'green', time: 'just now' }; this.alerts.update((items) => [alert, ...items].slice(0, 5)); });
  }

  private mapEntry(record: any): Entry { const name = record.personName ?? record.name ?? record.personId ?? 'Unknown visitor'; const exit = record.exitLocal ?? (record.exitUtc ? new Date(record.exitUtc).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—'); const entry = record.entryLocal ?? new Date(record.entryUtc).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); const dwell = record.dwellMinutes == null ? '—' : `${Math.floor(record.dwellMinutes / 60).toString().padStart(2, '0')}h ${Math.round(record.dwellMinutes % 60)}m`; return { name, initials: name.split(' ').map((part: string) => part[0]).join('').slice(0, 2).toUpperCase(), gender: record.gender ?? 'Unknown', entry, exit, dwell, status: record.exitUtc ? 'Exited' : 'Inside' }; }
  private toSeries(value: any): number[] { const source = value?.buckets ?? value?.data ?? value?.series ?? value ?? []; return Array.isArray(source) ? source.map((item: any) => this.number(item?.occupancy ?? item?.avg ?? item?.count ?? item?.value ?? item)) : []; }
  private toDemographics(value: any): { male: number; female: number }[] { const source = value?.buckets ?? value?.data ?? value?.series ?? value ?? []; return Array.isArray(source) ? source.map((item: any) => ({ male: this.number(item?.male ?? item?.maleCount), female: this.number(item?.female ?? item?.femaleCount) })) : []; }
  private number(value: any, fallback = 0): number { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback; }
  private message(error: any, fallback: string) { if (error?.status === 401) return 'Your session has expired. Please sign in again.'; if (error?.status === 504) return 'The staging analytics server timed out.'; return fallback; }
}
