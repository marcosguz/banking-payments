package com.slab.banking.payments.service.mapper;

import com.slab.banking.payments.dto.response.AccountResponseDTO;
import com.slab.banking.payments.model.Account;
import com.slab.banking.payments.utils.MoneyUtils;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring", implementationPackage = "<PACKAGE_NAME>.impl")
public interface AccountMapper {
    @Mapping(target = "customerId", source = "customer.customerId")
    @Mapping(target = "currency", constant = MoneyUtils.CURRENCY)
    AccountResponseDTO toResponse(Account account);

    List<AccountResponseDTO> toResponses(List<Account> accounts);
}
