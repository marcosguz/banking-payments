import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { IDEMPOTENCY_KEY } from '../../../core/interceptors/idempotency.interceptor';
import { ApiSuccess, Page } from '../../../core/models/api-envelope.model';
import { Payment, PaymentDetail, PaymentRequest } from '../../../core/models/banking.model';
import { EntityId } from '../../../core/models/entity-id.model';
import { ApiClient } from '../../../core/services/api-client.service';
import { PendingOperation } from '../../../core/services/idempotency.service';
import { jsonNumber, stringifyApiJson } from '../../../shared/utils/json-codec.utils';
import { toRequestAmount } from '../../../shared/utils/money.utils';
import { PageRequest } from '../../../shared/utils/pagination.utils';

export const PAYMENTS_PATH = '/payments';

@Injectable({ providedIn: 'root' })
export class PaymentApiService {
  private readonly api = inject(ApiClient);

  serializePaymentRequest(request: PaymentRequest): string {
    return stringifyApiJson({
      customerId: jsonNumber(request.customerId),
      accountId: jsonNumber(request.accountId),
      merchantId: jsonNumber(request.merchantId),
      amount: jsonNumber(toRequestAmount(request.amount)),
    });
  }

  createPayment(operation: PendingOperation): Observable<ApiSuccess<Payment>> {
    return this.api.post<Payment>(
      operation.path,
      operation.body,
      new HttpContext().set(IDEMPOTENCY_KEY, operation.key),
    );
  }

  getPayments(customerId: EntityId, page: PageRequest, accountId: EntityId | null): Observable<Page<Payment>> {
    return this.api
      .get<Page<Payment>>(`/customers/${encodeURIComponent(customerId)}/payments`, {
        page: page.page,
        size: page.size,
        accountId,
      })
      .pipe(map((response) => response.data));
  }

  getPaymentDetail(paymentId: EntityId, customerId: EntityId): Observable<PaymentDetail> {
    return this.api
      .get<PaymentDetail>(`${PAYMENTS_PATH}/${encodeURIComponent(paymentId)}`, { customerId })
      .pipe(map((response) => response.data));
  }
}
