package com.slab.banking.payments.service;

import com.slab.banking.payments.dto.response.MerchantResponseDTO;
import java.util.List;

public interface MerchantService {
    List<MerchantResponseDTO> getMerchants();
}
