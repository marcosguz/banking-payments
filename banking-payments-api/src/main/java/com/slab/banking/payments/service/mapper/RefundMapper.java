package com.slab.banking.payments.service.mapper;

import com.slab.banking.payments.dto.response.RefundResponseDTO;
import com.slab.banking.payments.model.Refund;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring", implementationPackage = "<PACKAGE_NAME>.impl")
public interface RefundMapper {
    @Mapping(target = "paymentId", source = "payment.paymentId")
    RefundResponseDTO toResponse(Refund refund);

    List<RefundResponseDTO> toResponses(List<Refund> refunds);
}
