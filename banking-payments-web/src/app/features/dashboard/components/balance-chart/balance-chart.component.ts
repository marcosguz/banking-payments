import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MoneyPipe } from '../../../../shared/pipes/money.pipe';
import { Money, formatMoney } from '../../../../shared/utils/money.utils';
import { BalancePoint, BalanceSummary } from '../../models/balance-chart.model';
import { calculateBalanceRange } from '../../utils/balance-chart.utils';

interface ChartPoint extends BalancePoint {
  readonly x: number;
  readonly y: number;
}

interface ChartTick {
  readonly y: number;
  readonly value: Money;
}

@Component({
  selector: 'bp-balance-chart',
  imports: [DatePipe, MoneyPipe],
  templateUrl: './balance-chart.component.html',
  styleUrl: './balance-chart.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BalanceChartComponent {
  readonly summary = input.required<BalanceSummary>();
  readonly currency = input('USD');

  protected readonly width = 800;
  protected readonly height = 260;

  protected readonly left = 130;
  protected readonly right = 24;
  protected readonly top = 20;
  protected readonly bottom = 220;

  private readonly selectedPointId = signal<string | null>(null);
  private readonly tooltipPointId = signal<string | null>(null);

  protected readonly tooltipWidth = 176;
  protected readonly tooltipHeight = 42;

  private readonly range = computed(() => calculateBalanceRange(this.summary().points));

  protected readonly chartPoints = computed<readonly ChartPoint[]>(() => {
    const points = this.summary().points;
    const plotWidth = this.width - this.left - this.right;

    return points.map((point, index) => ({
      ...point,
      x: points.length === 1 ? this.left + plotWidth / 2 : this.left + (index * plotWidth) / (points.length - 1),
      y: this.toY(point.balance),
    }));
  });

  protected readonly ticks = computed<readonly ChartTick[]>(() => {
    const { min, max } = this.range();
    const step = max.minus(min).div(4);

    return Array.from({ length: 5 }, (_, index) => {
      const value = max.minus(step.times(index));

      return {
        value,
        y: this.toY(value),
      };
    });
  });

  protected readonly linePath = computed(() =>
    this.chartPoints()
      .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
      .join(' '),
  );

  protected readonly areaPath = computed(() => {
    const points = this.chartPoints();

    if (points.length < 2) {
      return '';
    }

    const first = points[0];
    const last = points[points.length - 1];

    return `${this.linePath()} L ${last.x} ${this.bottom} L ${first.x} ${this.bottom} Z`;
  });

  protected readonly activePoint = computed(() => {
    const points = this.chartPoints();

    return points.find((point) => point.id === this.selectedPointId()) ?? points.at(-1) ?? null;
  });

  protected selectPoint(id: string): void {
    this.selectedPointId.set(id);
    this.tooltipPointId.set(id);
  }

  protected hideTooltip(): void {
    this.tooltipPointId.set(null);
  }

  protected readonly tooltip = computed(() => {
    const point = this.chartPoints().find((item) => item.id === this.tooltipPointId());

    if (!point) {
      return null;
    }

    const width = Math.max(this.tooltipWidth, 32 + formatMoney(point.balance, this.currency()).length * 7);

    const showOnLeft = point.x + width + 20 > this.width;

    const x = showOnLeft ? point.x - width - 12 : point.x + 12;

    const y = Math.max(4, Math.min(point.y - this.tooltipHeight / 2, this.height - this.tooltipHeight - 4));

    const arrowY = point.y - y;

    const arrowPath = showOnLeft
      ? `M ${width} ${arrowY - 5} L ${width + 7} ${arrowY} L ${width} ${arrowY + 5} Z`
      : `M 0 ${arrowY - 5} L -7 ${arrowY} L 0 ${arrowY + 5} Z`;

    return {
      point,
      x,
      y,
      width,
      arrowPath,
    };
  });

  protected pointLabel(point: BalancePoint): string {
    switch (point.type) {
      case 'INITIAL':
        return 'Saldo inicial';
      case 'PAYMENT':
        return 'Pago';
      case 'REFUND':
        return 'Devolución';
    }
  }

  protected accessibleLabel(point: BalancePoint): string {
    return `${this.pointLabel(point)}: ${formatMoney(point.balance, this.currency())}`;
  }

  private toY(balance: Money): number {
    const { min, max } = this.range();
    const ratio = max.minus(balance).div(max.minus(min));

    return this.top + ratio.toNumber() * (this.bottom - this.top);
  }
}
