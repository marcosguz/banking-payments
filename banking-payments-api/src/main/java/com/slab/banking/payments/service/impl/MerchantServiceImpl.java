package com.slab.banking.payments.service.impl;

import com.slab.banking.payments.dto.response.MerchantResponseDTO;
import com.slab.banking.payments.repository.MerchantRepository;
import com.slab.banking.payments.service.MerchantService;
import com.slab.banking.payments.service.mapper.MerchantMapper;
import java.util.List;
import org.slf4j.Logger;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class MerchantServiceImpl implements MerchantService {
    private final MerchantRepository merchantRepository;
    private final MerchantMapper merchantMapper;
    private final Logger logger;

    public MerchantServiceImpl(MerchantRepository merchantRepository, MerchantMapper merchantMapper, Logger logger) {
        this.merchantRepository = merchantRepository;
        this.merchantMapper = merchantMapper;
        this.logger = logger;
    }

    @Override
    public List<MerchantResponseDTO> getMerchants() {
        List<MerchantResponseDTO> merchants = merchantMapper.toResponses(merchantRepository.findAllByOrderByMerchantIdAsc());
        logger.debug("Comercios consultados: total={}", merchants.size());
        return merchants;
    }
}
