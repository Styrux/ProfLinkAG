package com.proflink.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class SupabaseRestClientConfigTests {

    @Test
    void configuresSupabaseUrlAndApiKeyHeader() {
        RestClient.Builder builder = RestClient.builder();
        MockRestServiceServer server = MockRestServiceServer.bindTo(builder).build();
        RestClient client = new SupabaseRestClientConfig().supabaseRestClient(
                builder,
                new SupabaseProperties("https://example.supabase.co", "test-api-key"));

        server.expect(requestTo("https://example.supabase.co/rest/v1/professors"))
                .andExpect(header("apikey", "test-api-key"))
                .andRespond(withSuccess("[]", MediaType.APPLICATION_JSON));

        String response = client.get()
                .uri("/rest/v1/professors")
                .retrieve()
                .body(String.class);

        assertThat(response).isEqualTo("[]");
        server.verify();
    }
}
