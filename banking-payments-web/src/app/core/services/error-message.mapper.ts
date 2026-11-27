import { ApiError, ApiErrorKind } from '../models/api-error.model';

/** Known public messages of banking-payments-api translated for the user interface. */
const KNOWN_API_MESSAGES: Readonly<Record<string, string>> = {
  'Insufficient account balance': 'Saldo insuficiente: el importe supera el saldo disponible de la cuenta.',
  'Refund amount exceeds refundable amount': 'El importe supera el remanente devolvible del pago.',
  'Payment already fully refunded': 'El pago ya fue devuelto completamente.',
  'Customer not found': 'El cliente seleccionado no está disponible.',
  'Account not found': 'La cuenta no está disponible para el cliente seleccionado.',
  'Merchant not found': 'El comercio seleccionado no está disponible.',
  'Payment not found': 'El pago no está disponible para el cliente seleccionado.',
  'Resource not found': 'El recurso solicitado no está disponible.',
  'Idempotency key conflict':
    'Conflicto de idempotencia: la clave de la operación ya fue usada con datos diferentes. No se reenvió la operación.',
  'Data conflict': 'La operación entra en conflicto con el estado actual de los datos.',
  'Invalid request': 'La solicitud contiene datos no válidos.',
  'Malformed request': 'La solicitud no tiene un formato válido.',
  'Missing idempotency key': 'Falta la clave de idempotencia de la operación.',
  'Invalid idempotency key': 'La clave de idempotencia de la operación no es válida.',
  'Internal server error': 'Error interno del servidor.',
  'Service temporarily unavailable': 'El servicio no está disponible temporalmente: el recurso está ocupado.',
};

const DEFAULT_MESSAGES: Readonly<Record<ApiErrorKind, string>> = {
  validation: 'La solicitud contiene datos no válidos.',
  'not-found': 'El recurso solicitado no está disponible.',
  conflict: 'La operación entra en conflicto con el estado actual de los datos.',
  'business-rule': 'La operación fue rechazada por una regla de negocio.',
  server: 'Error interno del servidor.',
  unavailable: 'El servicio no está disponible temporalmente.',
  network: 'No fue posible comunicarse con el servidor.',
  timeout: 'El servidor no respondió a tiempo.',
  'invalid-response': 'El servidor devolvió una respuesta no válida.',
  unknown: 'Ocurrió un error inesperado.',
};

export function toUserMessage(error: ApiError): string {
  const known = error.apiMessage !== null ? KNOWN_API_MESSAGES[error.apiMessage] : undefined;
  return known ?? DEFAULT_MESSAGES[error.kind];
}

/** Message shown when a financial POST ended without a confirmed result. */
export function uncertainOutcomeMessage(error: ApiError): string {
  return error.kind === 'unavailable'
    ? 'El servicio no estuvo disponible y la operación no se procesó. Puede reintentarla con la misma solicitud.'
    : 'No se pudo confirmar el resultado de la operación. Puede haberse procesado o no: reintente con la misma ' +
        'solicitud y la misma clave, el servidor no la duplicará.';
}
