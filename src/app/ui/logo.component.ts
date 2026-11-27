import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const SOURCES = {
  /** Fondos blancos o gris claro. */
  'horizontal-color': '/brand/logos/comfasucre-logo-horizontal-color-sm.png',
  /** Fondos navy, azul claro o degradado. */
  'horizontal-white': '/brand/logos/comfasucre-logo-horizontal-white-sm.png',
  color: '/brand/logos/comfasucre-logo-color-sm.png',
  white: '/brand/logos/comfasucre-logo-white-isocolor-sm.png',
};

export type LogoVariant = keyof typeof SOURCES;

/**
 * Logo institucional. `height` es la altura deseada; si el contenedor es más angosto, el logo se reduce
 * proporcionalmente en vez de desbordarse o cortarse. Nunca se deforma (Manual de Marca 2025).
 */
@Component({
  selector: 'app-logo',
  template: '<img [src]="src()" alt="Comfasucre" [style.max-height.px]="height()" />',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
      min-width: 0;
      max-width: 100%;
    }
    img {
      display: block;
      width: auto;
      height: auto;
      max-width: 100%;
      object-fit: contain;
    }
  `,
})
export class LogoComponent {
  // Por defecto, logo vertical oficial: isotipo arriba y "Comfasucre de todos" debajo.
  readonly variant = input<LogoVariant>('color');
  readonly height = input(40);
  protected readonly src = computed(() => SOURCES[this.variant()]);
}
