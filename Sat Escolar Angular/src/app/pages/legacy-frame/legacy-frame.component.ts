import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute, ParamMap, Router } from '@angular/router';
import { combineLatest } from 'rxjs';

@Component({
  selector: 'app-legacy-frame',
  templateUrl: './legacy-frame.component.html',
  styleUrl: './legacy-frame.component.css',
})
export class LegacyFrameComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);

  readonly iframeUrl = signal<SafeResourceUrl | null>(null);
  readonly loaded = signal(false);

  constructor() {
    combineLatest([
      this.route.data,
      this.route.paramMap,
      this.route.queryParamMap,
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([data, params, query]) => {
        this.buildUrl(data, params, query);
      });
  }

  @HostListener('window:message', ['$event'])
  onMessage(event: MessageEvent): void {
    if (event.origin !== location.origin) return;
    const data = event.data as { type?: string; href?: string } | null;
    if (!data || data.type !== 'sat:legacy-nav' || !data.href) return;
    this.navigateLegacy(data.href);
  }

  private buildUrl(
    data: Record<string, unknown>,
    params: ParamMap,
    query: ParamMap,
  ): void {
    const page =
      (data['page'] as string | undefined) || params.get('page') || 'casos';
    const section = params.get('section');
    const isIncidencia = section === 'incidencia';
    const isReporte = section === 'reporte';
    const isFicha = section === 'ficha';

    let search = 'embed=1';
    if (isIncidencia) search += '&incidencia=1';
    if (isReporte) search += '&reporte=1';
    if (isFicha) search += '&ficha=1';

    const legacySearch = query.get('search') || '';
    if (legacySearch) {
      const clean = legacySearch.replace(/^\?/, '').replace(/(^|&)embed=1/g, '');
      if (clean) search += `&${clean}`;
    }

    search += `&_r=${Date.now()}`;

    let url = `/pages/${page}.html?${search}`;
    const hash = isIncidencia || isReporte || isFicha ? '' : section || query.get('hash') || '';
    if (hash) url += `#${hash}`;

    this.loaded.set(false);
    this.iframeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
  }

  private navigateLegacy(href: string): void {
    let url: URL;
    try {
      url = new URL(href, location.origin);
    } catch {
      return;
    }
    if (url.origin !== location.origin) return;

    const file = url.pathname.split('/').pop() || '';
    const page = file.replace(/\.html?$/, '');
    const hash = url.hash.replace('#', '');
    const incidencia = url.searchParams.get('incidencia') === '1';
    const reporte = url.searchParams.get('reporte') === '1';
    const ficha = url.searchParams.get('ficha') === '1';

    switch (page) {
      case 'director':
        void this.router.navigateByUrl(
          incidencia ? '/app/director/incidencia' : `/app/director/${hash || 'dir-inicio'}`,
        );
        return;
      case 'psicologa':
        void this.router.navigateByUrl(`/app/psicologo/${hash || 'ps-inicio'}`);
        return;
      case 'docente':
        void this.router.navigateByUrl(
          incidencia ? '/app/docente/incidencia' : `/app/docente/${hash || 'doc-salones'}`,
        );
        return;
      case 'estudiante':
        if (reporte) {
          void this.router.navigateByUrl('/app/estudiante/reporte');
        } else if (ficha) {
          void this.router.navigateByUrl('/app/estudiante/ficha');
        } else {
          void this.router.navigateByUrl(`/app/estudiante/${hash || 'est-inicio'}`);
        }
        return;
      case 'casos':
        void this.router.navigateByUrl('/app/casos');
        return;
      case 'panel-institucional':
        void this.router.navigateByUrl('/app/panel');
        return;
      case 'notificaciones':
        void this.router.navigateByUrl('/app/notificaciones');
        return;
      default: {
        const search = url.search.replace(/^\?/, '').replace(/(^|&)embed=1/g, '');
        void this.router.navigate(['/app/legacy', page], {
          queryParams: { search, hash },
        });
      }
    }
  }
}
