package com.slab.banking.payments.service.mapper;

import com.slab.banking.payments.dto.response.MovementResponseDTO;
import com.slab.banking.payments.repository.MovementView;
import com.slab.banking.payments.utils.MoneyUtils;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring", implementationPackage = "<PACKAGE_NAME>.impl")
public interface MovementMapper {
    @Mapping(target = "currency", constant = MoneyUtils.CURRENCY)
    MovementResponseDTO toResponse(MovementView view);
}
