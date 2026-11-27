import { HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { IDEMPOTENCY_KEY } from '../../../core/interceptors/idempotency.interceptor';
import { ApiSuccess } from '../../../core/models/api-envelope.model';
import { Refund, RefundRequest } from '../../../core/models/banking.model';
import { EntityId } from '../../../core/models/entity-id.model';
import { ApiClient } from '../../../core/services/api-client.service';
import { PendingOperation } from '../../../core/services/idempotency.service';
import { jsonNumber, stringifyApiJson } from '../../../shared/utils/json-codec.utils';
import { toRequestAmount } from '../../../shared/utils/money.utils';

export function refundsPath(paymentId: EntityId): string {
  return `/payments/${encodeURIComponent(paymentId)}/refunds`;
}

@Injectable({ providedIn: 'root' })
export class RefundApiService {
  private readonly api = inject(ApiClient);

  serializeRefundRequest(request: RefundRequest): string {
    return stringifyApiJson({
      customerId: jsonNumber(request.customerId),
      amount: jsonNumber(toRequestAmount(request.amount)),
    });
  }

  createRefund(operation: PendingOperation): Observable<ApiSuccess<Refund>> {
    return this.api.post<Refund>(operation.path, operation.body, new HttpContext().set(IDEMPOTENCY_KEY, operation.key));
  }
}
