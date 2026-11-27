package com.slab.banking.payments.service.mapper;

import com.slab.banking.payments.dto.response.PaymentDetailResponseDTO;
import com.slab.banking.payments.dto.response.PaymentResponseDTO;
import com.slab.banking.payments.dto.response.RefundResponseDTO;
import com.slab.banking.payments.model.Payment;
import com.slab.banking.payments.model.PaymentStatus;
import com.slab.banking.payments.repository.PaymentView;
import com.slab.banking.payments.utils.MoneyUtils;
import java.math.BigDecimal;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;


@Mapper(componentModel = "spring", implementationPackage = "<PACKAGE_NAME>.impl", imports = {BigDecimal.class, PaymentStatus.class, MoneyUtils.class})
public interface PaymentMapper {
    @Mapping(target = "customerId", source = "account.customer.customerId")
    @Mapping(target = "accountId", source = "account.accountId")
    @Mapping(target = "merchantId", source = "merchant.merchantId")
    @Mapping(target = "merchantName", source = "merchant.name")
    @Mapping(target = "refundedAmount", expression = "java(MoneyUtils.normalize(BigDecimal.ZERO))")
    @Mapping(target = "refundableAmount", source = "amount")
    @Mapping(target = "currency", constant = MoneyUtils.CURRENCY)
    @Mapping(target = "status", expression = "java(PaymentStatus.COMPLETED)")
    PaymentResponseDTO toCreatedResponse(Payment payment);

    @Mapping(target = "refundedAmount", expression = "java(MoneyUtils.normalize(view.getRefundedAmount()))")
    @Mapping(target = "refundableAmount", expression = "java(MoneyUtils.normalize(view.getAmount().subtract(view.getRefundedAmount())))")
    @Mapping(target = "currency", constant = MoneyUtils.CURRENCY)
    @Mapping(target = "status", expression = "java(PaymentStatus.resolve(view.getAmount(), view.getRefundedAmount()))")
    PaymentResponseDTO toResponse(PaymentView view);

    @Mapping(target = "paymentId", source = "view.paymentId")
    @Mapping(target = "customerId", source = "view.customerId")
    @Mapping(target = "accountId", source = "view.accountId")
    @Mapping(target = "merchantId", source = "view.merchantId")
    @Mapping(target = "merchantName", source = "view.merchantName")
    @Mapping(target = "amount", source = "view.amount")
    @Mapping(target = "paymentDate", source = "view.paymentDate")
    @Mapping(target = "refundedAmount", expression = "java(MoneyUtils.normalize(view.getRefundedAmount()))")
    @Mapping(target = "refundableAmount", expression = "java(MoneyUtils.normalize(view.getAmount().subtract(view.getRefundedAmount())))")
    @Mapping(target = "currency", constant = MoneyUtils.CURRENCY)
    @Mapping(target = "status", expression = "java(PaymentStatus.resolve(view.getAmount(), view.getRefundedAmount()))")
    @Mapping(target = "refunds", source = "refunds")
    PaymentDetailResponseDTO toDetailResponse(PaymentView view, List<RefundResponseDTO> refunds);
}
