import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CUSTOMERS_JSON, provideApiTesting, successBody } from '../../../../../testing/api-testing';
import { OperationType } from '../../../../core/models/operation-type.enum';
import { CustomerContextService } from '../../../../core/services/customer-context.service';
import { IdempotencyService } from '../../../../core/services/idempotency.service';
import { CustomerSelectorComponent } from './customer-selector.component';

describe('CustomerSelectorComponent', () => {
  let context: CustomerContextService;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [CustomerSelectorComponent],
      providers: [...provideApiTesting(), provideRouter([])],
    });
    const controller = TestBed.inject(HttpTestingController);
    context = TestBed.inject(CustomerContextService);
    context.initialize();
    controller.expectOne('/api/v1/customers').flush(successBody(CUSTOMERS_JSON));
  });

  afterEach(() => sessionStorage.clear());

  it('changes the customer and returns to the dashboard', async () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(CustomerSelectorComponent);
    await fixture.whenStable();

    fixture.componentInstance['onSelect']('2');

    expect(context.selectedCustomerId()).toBe('2');
    expect(navigate).toHaveBeenCalledWith('/dashboard');
  });

  it('is presented as a customer selector, not as a login', async () => {
    const fixture = TestBed.createComponent(CustomerSelectorComponent);
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Cliente');
    expect(text.toLowerCase()).not.toContain('iniciar sesión');
  });

  it('does not change the customer while an operation is pending', async () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    TestBed.inject(IdempotencyService).begin(OperationType.Payment, '1', '/payments', '{}');
    const fixture = TestBed.createComponent(CustomerSelectorComponent);
    await fixture.whenStable();

    fixture.componentInstance['onSelect']('2');

    expect(context.selectedCustomerId()).toBe('1');
    expect(navigate).not.toHaveBeenCalled();
  });
});
