import { TestBed } from '@angular/core/testing';
import { MessageService } from 'primeng/api';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let service: NotificationService;
  let messages: MessageService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MessageService],
    });

    service = TestBed.inject(NotificationService);
    messages = TestBed.inject(MessageService);
  });

  it('starts without notifications', () => {
    expect(service.notifications()).toEqual([]);
    expect(service.totalUnread()).toBe(0);
  });

  it('publishes a success notification and emits a toast', () => {
    const add = vi.spyOn(messages, 'add');

    service.success('Pago confirmado', 'USD 15,50', '1');

    const notification = service.notifications()[0];

    expect(notification.summary).toBe('Pago confirmado');
    expect(notification.detail).toBe('USD 15,50');
    expect(notification.customerId).toBe('1');
    expect(notification.severity).toBe('success');
    expect(notification.read).toBe(false);
    expect(notification.id).toBeTruthy();
    expect(Number.isNaN(Date.parse(notification.createdAt))).toBe(false);
    expect(service.totalUnread()).toBe(1);

    expect(add).toHaveBeenCalledExactlyOnceWith({
      severity: 'success',
      summary: 'Pago confirmado',
      detail: 'USD 15,50',
      life: 5000,
    });
  });

  it('publishes uncertain outcomes as warnings', () => {
    const add = vi.spyOn(messages, 'add');

    service.warning('Resultado incierto', 'Reintente con la misma solicitud.', '2');

    expect(service.notifications()[0].severity).toBe('warn');

    expect(add).toHaveBeenCalledExactlyOnceWith({
      severity: 'warn',
      summary: 'Resultado incierto',
      detail: 'Reintente con la misma solicitud.',
      life: 7000,
    });
  });

  it('isolates customer notifications and includes global notifications', () => {
    service.success('James notification', 'Payment', '1');
    service.success('Emily notification', 'Refund', '2');
    service.warning('Global notification', 'System');

    expect(service.getByCustomer('1').map((item) => item.summary)).toEqual([
      'Global notification',
      'James notification',
    ]);

    expect(service.getByCustomer('2').map((item) => item.summary)).toEqual([
      'Global notification',
      'Emily notification',
    ]);

    expect(service.getByCustomer(null).length).toBe(1);
  });

  it('marks only an authorized notification as read', () => {
    service.success('James payment', 'USD 10,00', '1');
    service.success('Emily payment', 'USD 20,00', '2');

    const james = service.getByCustomer('1')[0];

    service.markAsRead(james.id, '2');

    expect(service.getByCustomer('1')[0].read).toBe(false);
    expect(service.totalUnread()).toBe(2);

    service.markAsRead(james.id, '1');

    expect(service.getByCustomer('1')[0].read).toBe(true);
    expect(service.getByCustomer('2')[0].read).toBe(false);
    expect(service.totalUnread()).toBe(1);
  });

  it('marks all notifications for the selected customer only', () => {
    service.success('James payment', 'USD 10,00', '1');
    service.success('Emily payment', 'USD 20,00', '2');
    service.success('Emily refund', 'USD 20,00', '2');

    service.markAllAsRead('2');

    expect(service.getByCustomer('2').every((item) => item.read)).toBe(true);

    expect(service.getByCustomer('1')[0].read).toBe(false);
    expect(service.totalUnread()).toBe(1);
  });

  it('orders notifications from newest to oldest', () => {
    service.success('First payment', 'USD 10,00', '1');
    service.success('Second payment', 'USD 20,00', '1');

    expect(service.getByCustomer('1').map((item) => item.summary)).toEqual(['Second payment', 'First payment']);
  });

  it('limits notifications to 50 per customer independently', () => {
    service.success('Emily payment', 'USD 10,00', '2');

    for (let index = 0; index < 55; index++) {
      service.success(`Payment ${index}`, 'USD 1,00', '1');
    }

    const notifications = service.getByCustomer('1');

    expect(notifications.length).toBe(50);
    expect(notifications[0].summary).toBe('Payment 54');
    expect(notifications[49].summary).toBe('Payment 5');

    expect(service.getByCustomer('2').length).toBe(1);
    expect(service.notifications().length).toBe(51);
  });
});
