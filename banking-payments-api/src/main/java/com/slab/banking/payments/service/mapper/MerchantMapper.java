package com.slab.banking.payments.service.mapper;

import com.slab.banking.payments.dto.response.MerchantResponseDTO;
import com.slab.banking.payments.model.Merchant;
import java.util.List;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", implementationPackage = "<PACKAGE_NAME>.impl")
public interface MerchantMapper {
    MerchantResponseDTO toResponse(Merchant merchant);
    List<MerchantResponseDTO> toResponses(List<Merchant> merchants);
}
