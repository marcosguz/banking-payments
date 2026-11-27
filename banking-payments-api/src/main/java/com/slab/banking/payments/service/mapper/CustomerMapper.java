package com.slab.banking.payments.service.mapper;

import com.slab.banking.payments.dto.response.CustomerResponseDTO;
import com.slab.banking.payments.model.Customer;
import java.util.List;
import org.mapstruct.Mapper;

@Mapper(componentModel = "spring", implementationPackage = "<PACKAGE_NAME>.impl")
public interface CustomerMapper {
    CustomerResponseDTO toResponse(Customer customer);
    List<CustomerResponseDTO> toResponses(List<Customer> customers);
}
