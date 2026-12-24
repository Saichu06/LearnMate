package com.learnmate.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;

/**
 * Configures the dedicated {@link RestClient} used by the Gemini integration layer
 * with explicit connect and read timeouts derived from {@link AppProperties.GeminiProperties}.
 */
@Configuration
public class GeminiClientConfig {

    @Bean("geminiRestClient")
    public RestClient geminiRestClient(AppProperties appProperties) {
        AppProperties.GeminiProperties gemini = appProperties.gemini();
        int timeoutMs = gemini.timeoutMs();

        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofMillis(Math.min(timeoutMs, 10_000)));
        requestFactory.setReadTimeout(Duration.ofMillis(timeoutMs));

        return RestClient.builder()
                .baseUrl(gemini.baseUrl().replaceAll("/+$", ""))
                .requestFactory(requestFactory)
                .build();
    }
}
