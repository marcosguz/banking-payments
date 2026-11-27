import { ComponentFixture } from '@angular/core/testing';

export function findButton(fixture: ComponentFixture<unknown>, label: string): HTMLButtonElement | null {
  const buttons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
  return buttons.find((button) => button.textContent?.trim().includes(label)) ?? null;
}

export async function clickButton(fixture: ComponentFixture<unknown>, label: string): Promise<void> {
  const button = findButton(fixture, label);
  if (button === null) {
    throw new Error(`Button "${label}" not found`);
  }
  button.click();
  await fixture.whenStable();
}

export function textOf(fixture: ComponentFixture<unknown>): string {
  return ((fixture.nativeElement as HTMLElement).textContent ?? '').replace(/\s+/g, ' ');
}
