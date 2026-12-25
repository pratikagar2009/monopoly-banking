package com.bankerstable.config;

import com.fasterxml.jackson.core.StreamReadConstraints;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** The longest real request is a Google sign-in at a kilobyte or two. Stop reading well before one hurts. */
@Configuration
public class JsonLimits {

    private static final int MAX_BYTES = 32 * 1024;

    @Bean
    Jackson2ObjectMapperBuilderCustomizer limitJsonSize() {
        return builder -> builder.postConfigurer(mapper -> mapper.getFactory().setStreamReadConstraints(
                StreamReadConstraints.builder().maxDocumentLength(MAX_BYTES).maxNestingDepth(20).build()));
    }
}
